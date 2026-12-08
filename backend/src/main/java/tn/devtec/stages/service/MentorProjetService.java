package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.CompetencePoidsRequest;
import tn.devtec.stages.dto.CreateProjetRequest;
import tn.devtec.stages.dto.ProjetResponse;
import tn.devtec.stages.dto.TacheRequest;
import tn.devtec.stages.dto.UpdateProjetRequest;
import tn.devtec.stages.entity.*;
import tn.devtec.stages.repository.*;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class MentorProjetService {

    private final ProjetStageRepository projetStageRepository;
    private final MentorRepository mentorRepository;
    private final NiveauEtudesRepository niveauEtudesRepository;
    private final CompetenceRepository competenceRepository;
    private final TacheRepository tacheRepository;
    private final TacheModeleRepository tacheModeleRepository;
    private final CandidatureRepository candidatureRepository;
    private final SelectionAutomatiqueService selectionAutomatiqueService;

    public record CompetenceItem(Long id, String libelle) {}

    @Transactional(readOnly = true)
    public List<ProjetResponse> listMyProjets(String mentorLogin) {
        Mentor mentor = getMentorOrThrow(mentorLogin);
        return projetStageRepository.findByMentorId(mentor.getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * Permet au Mentor d'ajouter une compétence qui n'existe pas encore dans le référentiel
     * (immédiatement disponible pour tous les mentors et candidats).
     */
    @Transactional
    public CompetenceItem createOrGetCompetence(String rawLibelle) {
        if (rawLibelle == null || rawLibelle.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le nom de la compétence est obligatoire.");
        }
        String clean = rawLibelle.trim().replaceAll("\\s+", " ");
        long letterCount = clean.chars().filter(Character::isLetter).count();
        if (clean.length() < 2 || clean.length() > 50 || letterCount < 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La compétence doit contenir entre 2 et 50 caractères (avec au moins une lettre)."
            );
        }

        Competence existing = competenceRepository.findByLibelleIgnoreCase(clean).orElse(null);
        if (existing != null) {
            return new CompetenceItem(existing.getId(), existing.getLibelle());
        }

        Competence saved = competenceRepository.save(Competence.builder().libelle(clean).build());
        return new CompetenceItem(saved.getId(), saved.getLibelle());
    }

    @Transactional
    public ProjetResponse createProjet(String mentorLogin, CreateProjetRequest req) {
        validateSessionAndDates(req.dateDebut(), req.dateFin(), req.dateLimiteCandidature());

        Mentor mentor = getMentorOrThrow(mentorLogin);
        String cleanTitre = req.titre().trim().replaceAll("\\s+", " ");

        // Éviter le doublon exact de titre pour le même mentor sur la même session/année
        boolean duplicateTitre = projetStageRepository.findByMentorId(mentor.getId()).stream()
                .anyMatch(p -> p.getTitre().equalsIgnoreCase(cleanTitre)
                        && req.moisRecrutement().equals(p.getMoisRecrutement())
                        && req.anneeRecrutement().equals(p.getAnneeRecrutement()));
        if (duplicateTitre) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Vous avez déjà publié un projet portant ce titre pour cette session."
            );
        }

        Set<NiveauEtudes> niveaux = new HashSet<>();
        if (req.niveauIds() != null && !req.niveauIds().isEmpty()) {
            niveaux.addAll(niveauEtudesRepository.findAllById(req.niveauIds()));
        }
        if (niveaux.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Veuillez sélectionner au moins un niveau d'études requis."
            );
        }

        if (req.competences() == null || req.competences().isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Veuillez ajouter au moins une compétence pondérée pour permettre le tri automatique."
            );
        }

        ProjetStage projet = ProjetStage.builder()
                .titre(cleanTitre)
                .dateDebut(req.dateDebut())
                .dateFin(req.dateFin())
                .objectifs(req.objectifs().trim())
                .dateLimiteCandidature(req.dateLimiteCandidature())
                .moisRecrutement(req.moisRecrutement())
                .anneeRecrutement(req.anneeRecrutement())
                .nbStagiairesMax(req.nbStagiairesMax())
                .scoreMinimal(req.scoreMinimal())
                .publie(true)
                .cloture(false)
                .mentor(mentor)
                .niveauxRequis(niveaux)
                .build();

        Set<Long> addedCompIds = new HashSet<>();
        for (CompetencePoidsRequest cpReq : req.competences()) {
            if (!addedCompIds.add(cpReq.competenceId())) {
                continue;
            }
            Competence comp = competenceRepository.findById(cpReq.competenceId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Compétence introuvable : " + cpReq.competenceId()));

            CompetenceProjet cp = CompetenceProjet.builder()
                    .projet(projet)
                    .competence(comp)
                    .poids(cpReq.poids())
                    .build();
            projet.getCompetences().add(cp);
        }

        projet = projetStageRepository.save(projet);
        return toResponse(projet);
    }

    @Transactional
    public ProjetResponse updateProjet(String mentorLogin, Long projetId, UpdateProjetRequest req) {
        ProjetStage projet = getOwnedProjetOrThrow(mentorLogin, projetId);

        if (projet.isCloture()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Impossible de modifier un projet déjà clôturé."
            );
        }

        validateSessionAndDates(req.dateDebut(), req.dateFin(), req.dateLimiteCandidature());

        String cleanTitre = req.titre().trim().replaceAll("\\s+", " ");
        boolean duplicateTitre = projetStageRepository.findByMentorId(projet.getMentor().getId()).stream()
                .anyMatch(p -> !p.getId().equals(projetId)
                        && p.getTitre().equalsIgnoreCase(cleanTitre)
                        && req.moisRecrutement().equals(p.getMoisRecrutement())
                        && req.anneeRecrutement().equals(p.getAnneeRecrutement()));
        if (duplicateTitre) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Vous avez déjà un autre projet avec ce titre sur cette session."
            );
        }

        long nbCandidatures = candidatureRepository.countByProjetId(projetId);

        projet.setTitre(cleanTitre);
        projet.setObjectifs(req.objectifs().trim());
        projet.setDateLimiteCandidature(req.dateLimiteCandidature());
        projet.setNbStagiairesMax(req.nbStagiairesMax());
        projet.setScoreMinimal(req.scoreMinimal());

        // Si aucune candidature reçue, le mentor peut aussi changer la session et les niveaux requis
        if (nbCandidatures == 0) {
            projet.setDateDebut(req.dateDebut());
            projet.setDateFin(req.dateFin());
            projet.setMoisRecrutement(req.moisRecrutement());
            projet.setAnneeRecrutement(req.anneeRecrutement());

            if (req.niveauIds() != null && !req.niveauIds().isEmpty()) {
                Set<NiveauEtudes> niveaux = new HashSet<>(niveauEtudesRepository.findAllById(req.niveauIds()));
                if (!niveaux.isEmpty()) {
                    projet.setNiveauxRequis(niveaux);
                }
            }
        }

        // Le mentor peut toujours ajouter/supprimer des compétences tant que le projet est ouvert
        if (req.competences() == null || req.competences().isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Veuillez conserver au moins une compétence pondérée pour le tri automatique."
            );
        }

        projet.getCompetences().clear();
        projetStageRepository.flush();
        Set<Long> addedCompIds = new HashSet<>();
        for (CompetencePoidsRequest cpReq : req.competences()) {
            if (!addedCompIds.add(cpReq.competenceId())) continue;
            Competence comp = competenceRepository.findById(cpReq.competenceId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Compétence introuvable : " + cpReq.competenceId()));
            projet.getCompetences().add(CompetenceProjet.builder()
                    .projet(projet)
                    .competence(comp)
                    .poids(cpReq.poids())
                    .build());
        }

        projet = projetStageRepository.saveAndFlush(projet);
        if (nbCandidatures > 0) {
            recalculateProjectScores(projet);
            selectionAutomatiqueService.updateProvisionalRanksOnOpenProjects();
        }
        return toResponse(projet);
    }

    private void recalculateProjectScores(ProjetStage projet) {
        List<Candidature> cands = candidatureRepository.findByProjetIdOrderByScoreDescDateCandidatureAsc(projet.getId());
        if (cands.isEmpty()) return;

        int totalPoids = projet.getCompetences().stream().mapToInt(CompetenceProjet::getPoids).sum();
        for (Candidature c : cands) {
            if (totalPoids == 0 || c.getCompetences() == null) {
                c.setScore(0);
                continue;
            }
            Set<Long> candCompIds = new HashSet<>();
            for (Competence comp : c.getCompetences()) {
                candCompIds.add(comp.getId());
            }
            int matchedPoids = 0;
            for (CompetenceProjet cp : projet.getCompetences()) {
                if (candCompIds.contains(cp.getCompetence().getId())) {
                    matchedPoids += cp.getPoids();
                }
            }
            c.setScore(Math.round((matchedPoids * 100.0f) / totalPoids));
        }
        candidatureRepository.saveAllAndFlush(cands);
    }

    @Transactional
    public ProjetResponse updateDateLimite(String mentorLogin, Long projetId, LocalDate nouvelleDateLimite) {
        ProjetStage projet = getOwnedProjetOrThrow(mentorLogin, projetId);

        if (projet.isCloture()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Impossible de modifier la date limite d'un projet déjà clôturé."
            );
        }

        if (nouvelleDateLimite == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La date limite est obligatoire.");
        }

        if (nouvelleDateLimite.isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date limite de candidature ne peut pas être avant aujourd'hui."
            );
        }

        if (projet.getDateDebut() != null && nouvelleDateLimite.isAfter(projet.getDateDebut())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date limite ne doit pas dépasser la date de début de la session (" + projet.getDateDebut() + ")."
            );
        }

        projet.setDateLimiteCandidature(nouvelleDateLimite);
        projet = projetStageRepository.save(projet);
        return toResponse(projet);
    }

    @Transactional
    public void deleteProjet(String mentorLogin, Long projetId) {
        ProjetStage projet = getOwnedProjetOrThrow(mentorLogin, projetId);
        if (projet.isCloture()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Suppression impossible : ce projet est déjà clôturé."
            );
        }
        long nbCandidatures = candidatureRepository.countByProjetId(projetId);
        if (nbCandidatures > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Suppression impossible : ce projet a déjà reçu " + nbCandidatures
                            + " candidature(s). Seul l'Agent RH peut clôturer l'offre à la date limite."
            );
        }
        projetStageRepository.delete(projet);
    }

    @Transactional(readOnly = true)
    public List<String> listTacheCatalogue() {
        return tacheModeleRepository.findAllByOrderByLibelleAsc().stream()
                .map(TacheModele::getLibelle)
                .toList();
    }

    @Transactional
    public ProjetResponse addTache(String mentorLogin, Long projetId, TacheRequest req) {
        ProjetStage projet = getOwnedProjetOrThrow(mentorLogin, projetId);

        String cleanLibelle = req.libelle().trim().replaceAll("\\s+", " ");
        if (cleanLibelle.length() < 3 || cleanLibelle.length() > 150) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le libellé de la tâche doit contenir entre 3 et 150 caractères."
            );
        }

        boolean duplicateTask = projet.getTaches().stream()
                .anyMatch(t -> t.getLibelle().equalsIgnoreCase(cleanLibelle));
        if (duplicateTask) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cette tâche existe déjà dans ce projet."
            );
        }

        Tache tache = Tache.builder()
                .libelle(cleanLibelle)
                .statut(req.statut() != null ? req.statut() : StatutTache.A_FAIRE)
                .projet(projet)
                .build();

        // Enregistrer définitivement la tâche dans le catalogue en base pour qu'elle reste toujours dans la liste
        if (tacheModeleRepository.findByLibelleIgnoreCase(cleanLibelle).isEmpty()) {
            tacheModeleRepository.save(TacheModele.builder().libelle(cleanLibelle).build());
        }

        projet.getTaches().add(tache);
        projet = projetStageRepository.save(projet);
        return toResponse(projet);
    }

    @Transactional
    public ProjetResponse updateTacheStatut(String mentorLogin, Long tacheId, StatutTache statut) {
        Tache tache = tacheRepository.findById(tacheId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tâche introuvable."));

        Mentor mentor = getMentorOrThrow(mentorLogin);
        if (!tache.getProjet().getMentor().getId().equals(mentor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé à cette tâche.");
        }

        tache.setStatut(statut);
        tacheRepository.save(tache);
        return toResponse(tache.getProjet());
    }

    @Transactional
    public ProjetResponse deleteTache(String mentorLogin, Long tacheId) {
        Tache tache = tacheRepository.findById(tacheId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tâche introuvable."));

        Mentor mentor = getMentorOrThrow(mentorLogin);
        ProjetStage projet = tache.getProjet();
        if (!projet.getMentor().getId().equals(mentor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé à cette tâche.");
        }

        projet.getTaches().remove(tache);
        projet = projetStageRepository.save(projet);
        return toResponse(projet);
    }

    private void validateSessionAndDates(LocalDate dateDebut, LocalDate dateFin, LocalDate dateLimite) {
        if (!dateFin.isAfter(dateDebut)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date de fin doit être strictement postérieure à la date de début."
            );
        }

        if (dateDebut.isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Impossible de créer ou modifier une offre pour une session déjà commencée (" + dateDebut + ")."
            );
        }

        if (dateLimite.isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date limite de candidature ne peut pas être avant aujourd'hui."
            );
        }

        if (dateLimite.isAfter(dateDebut)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date limite de candidature ne doit pas dépasser la date de début de la session (" + dateDebut + ")."
            );
        }
    }

    private Mentor getMentorOrThrow(String login) {
        return mentorRepository.findByCompteLogin(login)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profil Mentor introuvable."));
    }

    private ProjetStage getOwnedProjetOrThrow(String mentorLogin, Long projetId) {
        Mentor mentor = getMentorOrThrow(mentorLogin);
        ProjetStage projet = projetStageRepository.findById(projetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Projet introuvable."));

        if (!projet.getMentor().getId().equals(mentor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous n'êtes pas le mentor de ce projet.");
        }
        return projet;
    }

    private ProjetResponse toResponse(ProjetStage p) {
        List<ProjetResponse.NiveauItem> niveaux = p.getNiveauxRequis().stream()
                .map(n -> new ProjetResponse.NiveauItem(n.getId(), String.valueOf(n.getNiveau())))
                .toList();

        List<ProjetResponse.CompetencePoidsItem> competences = p.getCompetences().stream()
                .map(cp -> new ProjetResponse.CompetencePoidsItem(
                        cp.getCompetence().getId(),
                        cp.getCompetence().getLibelle(),
                        cp.getPoids()
                ))
                .toList();

        List<ProjetResponse.TacheItem> taches = p.getTaches().stream()
                .map(t -> new ProjetResponse.TacheItem(t.getId(), t.getLibelle(), t.getStatut()))
                .toList();

        List<Candidature> cands = candidatureRepository.findByProjetIdOrderByScoreDescDateCandidatureAsc(p.getId());
        cands.sort(Comparator.comparingInt((Candidature c) -> c.getRangClassement() != null ? c.getRangClassement() : 9999)
                .thenComparing((a, b) -> selectionAutomatiqueService.compareWithinProject(a, b, p)));

        List<ProjetResponse.CandidatResumeItem> candItems = cands.stream()
                .map(c -> new ProjetResponse.CandidatResumeItem(
                        c.getId(),
                        c.getPrenom() + " " + c.getNomCandidate(),
                        c.getEmail(),
                        String.valueOf(c.getNiveauEtudes().getNiveau()),
                        c.getScore(),
                        c.getRangClassement(),
                        c.getStatut(),
                        c.getMotifDecision()
                ))
                .toList();

        return new ProjetResponse(
                p.getId(),
                p.getTitre(),
                p.getDateDebut(),
                p.getDateFin(),
                p.getObjectifs(),
                p.getDateLimiteCandidature(),
                p.getMoisRecrutement(),
                p.getAnneeRecrutement(),
                p.isPublie(),
                p.isCloture(),
                p.getNbStagiairesMax(),
                p.getScoreMinimal(),
                cands.size(),
                p.getMentor().getPrenom() + " " + p.getMentor().getNom(),
                niveaux,
                competences,
                taches,
                candItems
        );
    }
}
