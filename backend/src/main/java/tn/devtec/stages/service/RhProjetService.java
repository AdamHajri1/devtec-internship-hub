package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.ProjetResponse;
import tn.devtec.stages.entity.ProjetStage;
import tn.devtec.stages.repository.ProjetStageRepository;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class RhProjetService {

    private final ProjetStageRepository projetStageRepository;

    @Transactional(readOnly = true)
    public List<ProjetResponse> listAllProjets() {
        return projetStageRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProjetResponse> listPublishedProjets() {
        return projetStageRepository
                .findByPublieTrueAndDateLimiteCandidatureGreaterThanEqual(LocalDate.now())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ProjetResponse togglePublie(Long projetId) {
        ProjetStage projet = projetStageRepository.findById(projetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Projet introuvable."));

        if (!projet.isPublie() && projet.getDateLimiteCandidature() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Une date limite de candidature est requise pour publier ce projet."
            );
        }

        projet.setPublie(!projet.isPublie());
        projet = projetStageRepository.save(projet);
        return toResponse(projet);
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
                p.getMentor().getPrenom() + " " + p.getMentor().getNom(),
                niveaux,
                competences,
                taches
        );
    }
}