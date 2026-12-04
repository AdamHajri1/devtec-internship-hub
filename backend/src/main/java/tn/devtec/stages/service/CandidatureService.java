package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.CandidatureResponse;
import tn.devtec.stages.dto.CreateCandidatureRequest;
import tn.devtec.stages.entity.*;
import tn.devtec.stages.repository.CandidatureRepository;
import tn.devtec.stages.repository.CompetenceRepository;
import tn.devtec.stages.repository.NiveauEtudesRepository;
import tn.devtec.stages.repository.ProjetStageRepository;
import tn.devtec.stages.repository.ConventionStageRepository;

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
                .nomCandidate(req.nomCandidate().trim())
                .prenom(req.prenom().trim())
                .email(normalizedEmail)
                .telephone(req.telephone())
                .adresse(req.adresse())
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
                    "Impossible de modifier le statut : une convention de stage a déjà été générée pour cette candidature."
            );
        }

        candidature.setStatut(statut);
        candidature = candidatureRepository.save(candidature);
        return toResponse(candidature);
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
                c.getProjet().getId(),
                c.getProjet().getTitre(),
                String.valueOf(c.getNiveauEtudes().getNiveau()),
                compLabels
        );
    }
}