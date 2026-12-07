package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.CandidatureResponse;
import tn.devtec.stages.dto.CreateCandidatureRequest;
import tn.devtec.stages.dto.UpdateStagiaireRequest;
import tn.devtec.stages.entity.*;
import tn.devtec.stages.repository.CandidatureRepository;
import tn.devtec.stages.repository.CompetenceRepository;
import tn.devtec.stages.repository.ConventionStageRepository;
import tn.devtec.stages.repository.NiveauEtudesRepository;
import tn.devtec.stages.repository.ProjetStageRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CandidatureService {

    private final CandidatureRepository candidatureRepository;
    private final ProjetStageRepository projetStageRepository;
    private final NiveauEtudesRepository niveauEtudesRepository;
    private final CompetenceRepository competenceRepository;
    private final ConventionStageRepository conventionStageRepository;

    @Transactional
    public CandidatureResponse postuler(CreateCandidatureRequest req) {
        ProjetStage projet = projetStageRepository.findById(req.projetId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Projet introuvable."));

        if (!projet.isPublie()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ce projet n'est pas ouvert aux candidatures.");
        }

        if (projet.getDateLimiteCandidature() != null
                && projet.getDateLimiteCandidature().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La date limite de candidature est dépassée.");
        }

        String cleanTel = req.telephone().trim();
        if (cleanTel.chars().distinct().count() == 1 && cleanTel.startsWith("0")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Numéro de téléphone invalide.");
        }

        String cleanAdresse = (req.adresse() != null && !req.adresse().isBlank())
                ? req.adresse().trim().replaceAll("\\s+", " ")
                : null;
        if (cleanAdresse != null && cleanAdresse.length() < 3) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "L'adresse doit contenir au moins 3 caractères (ou rester vide)."
            );
        }

        String normalizedEmail = req.email().trim().toLowerCase();
        if (candidatureRepository.existsByEmailAndProjetId(normalizedEmail, projet.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Vous avez déjà postulé à ce projet avec cet email.");
        }

        NiveauEtudes niveau = niveauEtudesRepository.findById(req.niveauId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Niveau d'études introuvable."));

        if (!projet.getNiveauxRequis().isEmpty()) {
            boolean niveauAccepte = projet.getNiveauxRequis().stream()
                    .anyMatch(n -> n.getId().equals(niveau.getId()));
            if (!niveauAccepte) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Votre niveau d'études ne correspond pas aux niveaux requis pour ce projet."
                );
            }
        }

        Set<Competence> candidateCompetences = new HashSet<>();
        if (req.competenceIds() != null && !req.competenceIds().isEmpty()) {
            candidateCompetences.addAll(competenceRepository.findAllById(req.competenceIds()));
        }

        int score = calculateWeightedScore(projet, candidateCompetences);

        Candidature candidature = Candidature.builder()
                .nomCandidate(req.nomCandidate().trim().replaceAll("\\s+", " "))
                .prenom(req.prenom().trim().replaceAll("\\s+", " "))
                .email(normalizedEmail)
                .telephone(cleanTel)
                .adresse(cleanAdresse)
                .dateCandidature(LocalDateTime.now())
                .statut(StatutCandidature.EN_ATTENTE)
                .score(score)
                .projet(projet)
                .niveauEtudes(niveau)
                .competences(candidateCompetences)
                .build();

        candidature = candidatureRepository.save(candidature);
        return toResponse(candidature);
    }

    @Transactional(readOnly = true)
    public List<CandidatureResponse> listForRh(Long projetId) {
        List<Candidature> list = (projetId != null)
                ? candidatureRepository.findByProjetIdOrderByScoreDescDateCandidatureAsc(projetId)
                : candidatureRepository.findAllByOrderByScoreDescDateCandidatureAsc();

        return list.stream().map(this::toResponse).toList();
    }

    @Transactional
    public CandidatureResponse updateStatut(Long candidatureId, StatutCandidature statut) {
        Candidature candidature = candidatureRepository.findById(candidatureId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Candidature introuvable."));

        if (conventionStageRepository.existsByCandidatureId(candidatureId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Impossible de modifier le statut : une convention de stage a déjà été générée pour ce stagiaire."
            );
        }

        candidature.setStatut(statut);
        candidature = candidatureRepository.save(candidature);
        return toResponse(candidature);
    }

    @Transactional
    public CandidatureResponse updateStagiaireInfo(Long candidatureId, UpdateStagiaireRequest req) {
        Candidature candidature = candidatureRepository.findById(candidatureId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Stagiaire / candidature introuvable."));

        String cleanTel = req.telephone().trim();
        if (cleanTel.chars().distinct().count() == 1 && cleanTel.startsWith("0")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Numéro de téléphone invalide.");
        }

        String cleanAdresse = (req.adresse() != null && !req.adresse().isBlank())
                ? req.adresse().trim().replaceAll("\\s+", " ")
                : null;
        if (cleanAdresse != null && cleanAdresse.length() < 3) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "L'adresse doit contenir au moins 3 caractères (ou rester vide)."
            );
        }

        String normalizedEmail = req.email().trim().toLowerCase();
        if (candidatureRepository.existsByEmailAndProjetIdAndIdNot(
                normalizedEmail, candidature.getProjet().getId(), candidatureId
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cet email est déjà utilisé par une autre candidature sur ce même projet."
            );
        }

        candidature.setNomCandidate(req.nomCandidate().trim().replaceAll("\\s+", " "));
        candidature.setPrenom(req.prenom().trim().replaceAll("\\s+", " "));
        candidature.setEmail(normalizedEmail);
        candidature.setTelephone(cleanTel);
        candidature.setAdresse(cleanAdresse);

        candidature = candidatureRepository.save(candidature);
        return toResponse(candidature);
    }

    @Transactional
    public void deleteCandidature(Long candidatureId) {
        Candidature candidature = candidatureRepository.findById(candidatureId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Candidature introuvable."));

        if (conventionStageRepository.existsByCandidatureId(candidatureId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Suppression impossible : une convention de stage est liée à ce stagiaire. Annulez d'abord la convention."
            );
        }

        candidatureRepository.delete(candidature);
    }

    private int calculateWeightedScore(ProjetStage projet, Set<Competence> candidateCompetences) {
        if (projet.getCompetences().isEmpty()) {
            return 0;
        }

        Set<Long> candidateCompIds = candidateCompetences.stream()
                .map(Competence::getId)
                .collect(Collectors.toSet());

        int totalPoids = 0;
        int matchedPoids = 0;

        for (CompetenceProjet cp : projet.getCompetences()) {
            totalPoids += cp.getPoids();
            if (candidateCompIds.contains(cp.getCompetence().getId())) {
                matchedPoids += cp.getPoids();
            }
        }

        if (totalPoids == 0) {
            return 0;
        }
        return Math.round((matchedPoids * 100.0f) / totalPoids);
    }

    private CandidatureResponse toResponse(Candidature c) {
        List<String> compLabels = c.getCompetences().stream()
                .map(Competence::getLibelle)
                .sorted()
                .toList();

        ProjetStage p = c.getProjet();
        Mentor m = p.getMentor();
        int totalTaches = p.getTaches() != null ? p.getTaches().size() : 0;
        int tachesTerminees = p.getTaches() != null
                ? (int) p.getTaches().stream().filter(t -> t.getStatut() == StatutTache.TERMINE).count()
                : 0;

        return new CandidatureResponse(
                c.getId(),
                c.getNomCandidate(),
                c.getPrenom(),
                c.getEmail(),
                c.getTelephone(),
                c.getAdresse(),
                c.getDateCandidature(),
                c.getStatut(),
                c.getScore(),
                p.getId(),
                p.getTitre(),
                m != null ? (m.getPrenom() + " " + m.getNom()) : "—",
                p.getDateDebut(),
                p.getDateFin(),
                totalTaches,
                tachesTerminees,
                String.valueOf(c.getNiveauEtudes().getNiveau()),
                compLabels
        );
    }
}
