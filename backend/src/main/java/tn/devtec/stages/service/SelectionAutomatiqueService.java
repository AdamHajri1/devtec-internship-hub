package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.devtec.stages.entity.*;
import tn.devtec.stages.repository.CandidatureRepository;
import tn.devtec.stages.repository.ConventionStageRepository;
import tn.devtec.stages.repository.ProjetStageRepository;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SelectionAutomatiqueService {

    private final ProjetStageRepository projetStageRepository;
    private final CandidatureRepository candidatureRepository;
    private final ConventionStageRepository conventionStageRepository;
    private final EmailService emailService;

    private record PickedSlot(
            Candidature candidature,
            ProjetStage projet,
            int placement,
            int naturalEligibleRank
    ) {}

    /**
     * Exécute le classement automatique sur tous les projets clôturés et résout
     * l'ensemble des conflits multi-stages (un même étudiant retenu dans 2+ stages,
     * même placement ou placements différents) avec repêchage automatique en cascade.
     */
    @Transactional
    public void executerSelectionGlobale() {
        executerSelectionGlobale(null);
    }

    @Transactional
    public void executerSelectionGlobale(Long newlyClosedProjetId) {
        List<ProjetStage> closedProjets = projetStageRepository.findByClotureTrue();
        if (closedProjets.isEmpty()) {
            return;
        }

        List<Candidature> allClosedCandidatures = candidatureRepository.findByProjetClotureTrue();
        if (allClosedCandidatures.isEmpty()) {
            return;
        }

        // Sauvegarder les statuts précédents pour n'envoyer des emails qu'au projet nouvellement clôturé
        // et aux candidatures dont le statut a changé suite à un repêchage/conflit multi-stages.
        Map<Long, StatutCandidature> previousStatusById = new HashMap<>();
        for (Candidature c : allClosedCandidatures) {
            previousStatusById.put(c.getId(), c.getStatut());
        }

        // 1. Identifier les conventions déjà signées/générées (verrouillées définitivement)
        Set<Long> lockedCandidatureIds = conventionStageRepository.findAll().stream()
                .map(conv -> conv.getCandidature().getId())
                .collect(Collectors.toSet());

        // 2. Unifier l'identité étudiant (par email normalisé OU même numéro de téléphone 8 chiffres)
        Map<Long, String> studentIdentityByCandId = buildStudentIdentities(allClosedCandidatures);

        // Étudiants déjà verrouillés par une convention officielle sur un projet
        Map<String, ProjetStage> lockedStudentToProjet = new HashMap<>();
        for (Candidature c : allClosedCandidatures) {
            if (lockedCandidatureIds.contains(c.getId())) {
                lockedStudentToProjet.put(studentIdentityByCandId.get(c.getId()), c.getProjet());
            }
        }

        // Grouper les candidatures par projet clôturé et calculer leur rang brut déterministe
        Map<Long, List<Candidature>> candidaturesByProjet = allClosedCandidatures.stream()
                .collect(Collectors.groupingBy(c -> c.getProjet().getId()));

        Map<Long, Integer> rawRankByCandId = new HashMap<>();
        Map<Long, List<Candidature>> eligibleUnlockedByProjet = new HashMap<>();
        Map<Long, Integer> lockedCountByProjet = new HashMap<>();
        Map<Long, String> immediateRefusalReasons = new HashMap<>();

        for (ProjetStage p : closedProjets) {
            List<Candidature> list = new ArrayList<>(candidaturesByProjet.getOrDefault(p.getId(), List.of()));
            list.sort((a, b) -> compareWithinProject(a, b, p));

            int rank = 1;
            int lockedOnThisProject = 0;
            List<Candidature> eligibleUnlocked = new ArrayList<>();

            for (Candidature c : list) {
                rawRankByCandId.put(c.getId(), rank++);

                if (lockedCandidatureIds.contains(c.getId())) {
                    lockedOnThisProject++;
                    continue;
                }

                String studentKey = studentIdentityByCandId.get(c.getId());
                ProjetStage committedProj = lockedStudentToProjet.get(studentKey);
                if (committedProj != null && !committedProj.getId().equals(p.getId())) {
                    immediateRefusalReasons.put(
                            c.getId(),
                            "Refusé automatiquement : déjà engagé avec convention sur « " + committedProj.getTitre() + " »."
                    );
                    continue;
                }

                if (!isNiveauEligible(c, p)) {
                    immediateRefusalReasons.put(
                            c.getId(),
                            "Refusé automatiquement : niveau d'études non éligible pour ce projet."
                    );
                    continue;
                }

                if (c.getScore() <= 0 || c.getScore() < p.getScoreMinimal()) {
                    immediateRefusalReasons.put(
                            c.getId(),
                            "Refusé automatiquement : score de compatibilité (" + c.getScore()
                                    + "%) inférieur au score minimal exigé (" + p.getScoreMinimal() + "%)."
                    );
                    continue;
                }

                eligibleUnlocked.add(c);
            }

            lockedCountByProjet.put(p.getId(), lockedOnThisProject);
            eligibleUnlockedByProjet.put(p.getId(), eligibleUnlocked);
        }

        // 3. Boucle d'affectation globale & résolution des conflits multi-stages avec cascade
        Map<Long, String> multiStageEliminatedReasons = new HashMap<>();
        Map<Long, PickedSlot> finalPickedByCandId = new HashMap<>();

        boolean conflictFound = true;
        int safetyGuard = allClosedCandidatures.size() + 5;

        while (conflictFound && safetyGuard-- > 0) {
            conflictFound = false;
            finalPickedByCandId.clear();
            Map<String, List<PickedSlot>> slotsByStudent = new HashMap<>();

            for (ProjetStage p : closedProjets) {
                int lockedCount = lockedCountByProjet.getOrDefault(p.getId(), 0);
                int remainingSeats = Math.max(0, p.getNbStagiairesMax() - lockedCount);
                if (remainingSeats == 0) {
                    continue;
                }

                List<Candidature> eligibles = eligibleUnlockedByProjet.getOrDefault(p.getId(), List.of());
                int seatIndex = 0;
                int naturalEligiblePos = lockedCount;

                for (Candidature c : eligibles) {
                    naturalEligiblePos++;
                    if (multiStageEliminatedReasons.containsKey(c.getId())) {
                        continue;
                    }
                    if (seatIndex < remainingSeats) {
                        int placement = lockedCount + seatIndex + 1;
                        PickedSlot slot = new PickedSlot(c, p, placement, naturalEligiblePos);
                        finalPickedByCandId.put(c.getId(), slot);
                        String studentKey = studentIdentityByCandId.get(c.getId());
                        slotsByStudent.computeIfAbsent(studentKey, k -> new ArrayList<>()).add(slot);
                        seatIndex++;
                    }
                }
            }

            // Vérifier si un même candidat est provisoirement accepté dans 2 ou plusieurs stages
            for (Map.Entry<String, List<PickedSlot>> entry : slotsByStudent.entrySet()) {
                List<PickedSlot> slots = entry.getValue();
                if (slots.size() > 1) {
                    conflictFound = true;
                    slots.sort(this::compareMultiStagePriority);
                    PickedSlot winner = slots.get(0);

                    for (int i = 1; i < slots.size(); i++) {
                        PickedSlot loser = slots.get(i);
                        multiStageEliminatedReasons.put(
                                loser.candidature().getId(),
                                "Refusé automatiquement : retenu en priorité sur « "
                                        + winner.projet().getTitre()
                                        + " » (Place #" + winner.placement()
                                        + ", Score " + winner.candidature().getScore() + "%)."
                        );
                    }
                }
            }
        }

        // 4. Appliquer les décisions finales sur chaque candidature des projets clôturés
        for (Candidature c : allClosedCandidatures) {
            int rawRank = rawRankByCandId.getOrDefault(c.getId(), 1);
            c.setRangClassement(rawRank);

            if (lockedCandidatureIds.contains(c.getId())) {
                c.setStatut(StatutCandidature.ACCEPTEE);
                c.setMotifDecision(
                        "Accepté (Convention officielle établie — Classé #" + rawRank
                                + ", Score " + c.getScore() + "%)."
                );
            } else if (finalPickedByCandId.containsKey(c.getId())) {
                PickedSlot slot = finalPickedByCandId.get(c.getId());
                c.setStatut(StatutCandidature.ACCEPTEE);
                boolean promotedByCascade = slot.naturalEligibleRank() > slot.projet().getNbStagiairesMax();
                if (promotedByCascade) {
                    c.setMotifDecision(
                            "Accepté automatiquement par repêchage en cascade (Place #"
                                    + slot.placement() + "/" + slot.projet().getNbStagiairesMax()
                                    + " — Score " + c.getScore() + "% ≥ min "
                                    + slot.projet().getScoreMinimal() + "%)."
                    );
                } else {
                    c.setMotifDecision(
                            "Accepté automatiquement (Place #"
                                    + slot.placement() + "/" + slot.projet().getNbStagiairesMax()
                                    + " — Score " + c.getScore() + "% ≥ min "
                                    + slot.projet().getScoreMinimal() + "%)."
                    );
                }
            } else if (immediateRefusalReasons.containsKey(c.getId())) {
                c.setStatut(StatutCandidature.REFUSEE);
                c.setMotifDecision(immediateRefusalReasons.get(c.getId()));
            } else if (multiStageEliminatedReasons.containsKey(c.getId())) {
                c.setStatut(StatutCandidature.REFUSEE);
                c.setMotifDecision(multiStageEliminatedReasons.get(c.getId()));
            } else {
                ProjetStage p = c.getProjet();
                c.setStatut(StatutCandidature.REFUSEE);
                c.setMotifDecision(
                        "Refusé automatiquement : quota maximal atteint ("
                                + p.getNbStagiairesMax() + " place(s), classé #" + rawRank
                                + " avec " + c.getScore() + "%)."
                );
            }
        }

        candidatureRepository.saveAll(allClosedCandidatures);

        // 5. Envoyer les emails professionnels (Accepté + QR Code / Refusé sans QR) de manière asynchrone
        for (Candidature c : allClosedCandidatures) {
            boolean isNewlyClosed = newlyClosedProjetId != null
                    && c.getProjet().getId().equals(newlyClosedProjetId);
            StatutCandidature prev = previousStatusById.get(c.getId());
            boolean statusChanged = prev != c.getStatut();

            if (isNewlyClosed || statusChanged) {
                EmailService.EmailNotificationData payload = toEmailPayload(c);
                if (c.getStatut() == StatutCandidature.ACCEPTEE) {
                    emailService.sendAcceptedEmail(payload);
                } else if (c.getStatut() == StatutCandidature.REFUSEE) {
                    emailService.sendRejectedEmail(payload);
                }
            }
        }

        // 6. Mettre aussi à jour le rang prévisionnel des projets encore ouverts (EN_ATTENTE)
        updateProvisionalRanksOnOpenProjects();
    }

    private EmailService.EmailNotificationData toEmailPayload(Candidature c) {
        ProjetStage p = c.getProjet();
        Mentor m = p.getMentor();
        List<String> compLabels = c.getCompetences() != null
                ? c.getCompetences().stream().map(Competence::getLibelle).sorted().toList()
                : List.of();
        List<EmailService.TaskSnapshot> taches = p.getTaches() != null
                ? p.getTaches().stream()
                .map(t -> new EmailService.TaskSnapshot(t.getLibelle(), String.valueOf(t.getStatut())))
                .toList()
                : List.of();

        return new EmailService.EmailNotificationData(
                c.getEmail(),
                c.getPrenom(),
                c.getNomCandidate(),
                c.getTelephone(),
                c.getNiveauEtudes() != null ? String.valueOf(c.getNiveauEtudes().getNiveau()) : "—",
                c.getScore(),
                c.getRangClassement(),
                c.getMotifDecision(),
                p.getTitre(),
                p.getObjectifs(),
                p.getDateDebut(),
                p.getDateFin(),
                p.getDateLimiteCandidature(),
                p.getScoreMinimal(),
                p.getNbStagiairesMax(),
                m != null ? (m.getPrenom() + " " + m.getNom()) : "—",
                m != null ? m.getSpecialite() : null,
                m != null ? m.getEmail() : null,
                compLabels,
                taches
        );
    }

    @Transactional
    public void updateProvisionalRanksOnOpenProjects() {
        List<Candidature> openCandidatures = candidatureRepository.findByProjetClotureFalse();
        if (openCandidatures.isEmpty()) {
            return;
        }

        Map<Long, List<Candidature>> byProj = openCandidatures.stream()
                .collect(Collectors.groupingBy(c -> c.getProjet().getId()));

        for (List<Candidature> list : byProj.values()) {
            if (list.isEmpty()) continue;
            ProjetStage p = list.get(0).getProjet();
            list.sort((a, b) -> compareWithinProject(a, b, p));
            int r = 1;
            for (Candidature c : list) {
                c.setRangClassement(r++);
                c.setStatut(StatutCandidature.EN_ATTENTE);
                if (c.getScore() < p.getScoreMinimal() || c.getScore() <= 0) {
                    c.setMotifDecision(
                            "En attente de clôture (score " + c.getScore()
                                    + "% inférieur au minimum requis de " + p.getScoreMinimal() + "%)."
                    );
                } else {
                    c.setMotifDecision(
                            "En attente de la clôture des candidatures (pré-classé #"
                                    + c.getRangClassement() + ")."
                    );
                }
            }
        }
        candidatureRepository.saveAll(openCandidatures);
    }

    /**
     * Comparateur déterministe au sein d'un MÊME projet :
     * 1. Score de compatibilité (%) décroissant
     * 2. Nombre de compétences du projet maîtrisées décroissant
     * 3. Niveau d'études décroissant (INGENIEUR > MASTERE > LICENCE)
     * 4. Date de candidature croissante (premier arrivé, premier servi)
     * 5. ID croissant
     */
    public int compareWithinProject(Candidature a, Candidature b, ProjetStage p) {
        int cmpScore = Integer.compare(b.getScore(), a.getScore());
        if (cmpScore != 0) return cmpScore;

        int cmpMatched = Integer.compare(countMatchedSkills(b, p), countMatchedSkills(a, p));
        if (cmpMatched != 0) return cmpMatched;

        int cmpNiveau = Integer.compare(niveauRank(b.getNiveauEtudes()), niveauRank(a.getNiveauEtudes()));
        if (cmpNiveau != 0) return cmpNiveau;

        if (a.getDateCandidature() != null && b.getDateCandidature() != null) {
            int cmpDate = a.getDateCandidature().compareTo(b.getDateCandidature());
            if (cmpDate != 0) return cmpDate;
        }

        return Long.compare(a.getId(), b.getId());
    }

    /**
     * Comparateur de priorité lorsqu'un MÊME étudiant est accepté dans 2+ stages :
     * 1. Meilleur placement (Place #1 bat Place #2, #2 bat #3...)
     * 2. À même placement (ex: 1er dans deux stages) -> Meilleur score (%) décroissant
     * 3. À même placement et même score -> Plus grande marge au-dessus du score minimal du projet,
     *    puis nombre de compétences du projet maîtrisées décroissant
     * 4. À égalité totale -> Candidature déposée en premier par l'étudiant (dateCandidature croissante)
     */
    private int compareMultiStagePriority(PickedSlot s1, PickedSlot s2) {
        int cmpPlacement = Integer.compare(s1.placement(), s2.placement());
        if (cmpPlacement != 0) return cmpPlacement;

        int cmpScore = Integer.compare(s2.candidature().getScore(), s1.candidature().getScore());
        if (cmpScore != 0) return cmpScore;

        int margin1 = s1.candidature().getScore() - s1.projet().getScoreMinimal();
        int margin2 = s2.candidature().getScore() - s2.projet().getScoreMinimal();
        int cmpMargin = Integer.compare(margin2, margin1);
        if (cmpMargin != 0) return cmpMargin;

        int matched1 = countMatchedSkills(s1.candidature(), s1.projet());
        int matched2 = countMatchedSkills(s2.candidature(), s2.projet());
        int cmpMatched = Integer.compare(matched2, matched1);
        if (cmpMatched != 0) return cmpMatched;

        if (s1.candidature().getDateCandidature() != null && s2.candidature().getDateCandidature() != null) {
            int cmpDate = s1.candidature().getDateCandidature().compareTo(s2.candidature().getDateCandidature());
            if (cmpDate != 0) return cmpDate;
        }

        return Long.compare(s1.candidature().getId(), s2.candidature().getId());
    }

    private boolean isNiveauEligible(Candidature c, ProjetStage p) {
        if (p.getNiveauxRequis() == null || p.getNiveauxRequis().isEmpty()) {
            return true;
        }
        return p.getNiveauxRequis().stream()
                .anyMatch(n -> n.getId().equals(c.getNiveauEtudes().getId()));
    }

    private int countMatchedSkills(Candidature c, ProjetStage p) {
        if (c.getCompetences() == null || p.getCompetences() == null) return 0;
        Set<Long> candIds = c.getCompetences().stream()
                .map(Competence::getId)
                .collect(Collectors.toSet());
        int count = 0;
        for (CompetenceProjet cp : p.getCompetences()) {
            if (candIds.contains(cp.getCompetence().getId())) {
                count++;
            }
        }
        return count;
    }

    private int niveauRank(NiveauEtudes ne) {
        if (ne == null || ne.getNiveau() == null) return 0;
        return switch (ne.getNiveau()) {
            case INGENIEUR -> 3;
            case MASTERE -> 2;
            case LICENCE -> 1;
        };
    }

    private Map<Long, String> buildStudentIdentities(List<Candidature> candidatures) {
        Map<String, String> parent = new HashMap<>();

        java.util.function.Function<String, String> find = new java.util.function.Function<>() {
            @Override
            public String apply(String x) {
                String p = parent.getOrDefault(x, x);
                if (!p.equals(x)) {
                    p = this.apply(p);
                    parent.put(x, p);
                } else {
                    parent.putIfAbsent(x, x);
                }
                return p;
            }
        };

        for (Candidature c : candidatures) {
            String emailKey = "E:" + c.getEmail().trim().toLowerCase();
            find.apply(emailKey);
            if (c.getTelephone() != null && !c.getTelephone().isBlank()) {
                String telKey = "T:" + c.getTelephone().trim();
                String r1 = find.apply(emailKey);
                String r2 = find.apply(telKey);
                if (!r1.equals(r2)) {
                    parent.put(r2, r1);
                }
            }
        }

        Map<Long, String> result = new HashMap<>();
        for (Candidature c : candidatures) {
            String emailKey = "E:" + c.getEmail().trim().toLowerCase();
            result.put(c.getId(), find.apply(emailKey));
        }
        return result;
    }
}
