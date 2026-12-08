package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.ProjetResponse;
import tn.devtec.stages.entity.Candidature;
import tn.devtec.stages.entity.ProjetStage;
import tn.devtec.stages.repository.CandidatureRepository;
import tn.devtec.stages.repository.ProjetStageRepository;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class RhProjetService {

    private final ProjetStageRepository projetStageRepository;
    private final CandidatureRepository candidatureRepository;
    private final SelectionAutomatiqueService selectionAutomatiqueService;

    @Transactional(readOnly = true)
    public List<ProjetResponse> listAllProjets() {
        return projetStageRepository.findAll().stream()
                .map(p -> toResponse(p, true))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProjetResponse> listPublishedProjets() {
        return projetStageRepository
                .findByPublieTrueAndClotureFalseAndDateLimiteCandidatureGreaterThanEqual(LocalDate.now())
                .stream()
                .map(p -> toResponse(p, false))
                .toList();
    }

    /**
     * Clôture d'un projet par l'Agent RH (à partir du jour de la date limite),
     * puis lancement de la sélection automatique globale (quota, score minimal,
     * conflits multi-stages et repêchage en cascade).
     */
    @Transactional
    public ProjetResponse cloturerProjet(Long projetId) {
        ProjetStage projet = projetStageRepository.findById(projetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Projet introuvable."));

        if (projet.isCloture()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Ce projet est déjà clôturé et la sélection automatique a déjà été effectuée."
            );
        }

        if (projet.getDateLimiteCandidature() != null
                && LocalDate.now().isBefore(projet.getDateLimiteCandidature())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La clôture n'est possible qu'à partir du jour de la date limite de candidature ("
                            + projet.getDateLimiteCandidature() + ")."
            );
        }

        projet.setCloture(true);
        projet.setPublie(false);
        projetStageRepository.saveAndFlush(projet);

        selectionAutomatiqueService.executerSelectionGlobale(projetId);

        ProjetStage refreshed = projetStageRepository.findById(projetId).orElse(projet);
        return toResponse(refreshed, true);
    }

    @Transactional
    public ProjetResponse updateDateLimite(Long projetId, LocalDate nouvelleDateLimite) {
        ProjetStage projet = projetStageRepository.findById(projetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Projet introuvable."));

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
                    "La date limite de candidature ne peut pas être dans le passé."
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
        return toResponse(projet, true);
    }

    private ProjetResponse toResponse(ProjetStage p, boolean includeCandidatures) {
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

        List<ProjetResponse.CandidatResumeItem> candItems = List.of();
        long nbCandidatures = 0L;

        if (includeCandidatures) {
            List<Candidature> cands = candidatureRepository.findByProjetIdOrderByScoreDescDateCandidatureAsc(p.getId());
            cands.sort(Comparator
                    .comparingInt((Candidature c) -> c.getRangClassement() != null ? c.getRangClassement() : 9999)
                    .thenComparing((a, b) -> selectionAutomatiqueService.compareWithinProject(a, b, p)));

            nbCandidatures = cands.size();
            candItems = cands.stream()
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
        }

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
                nbCandidatures,
                p.getMentor().getPrenom() + " " + p.getMentor().getNom(),
                niveaux,
                competences,
                taches,
                candItems
        );
    }
}
