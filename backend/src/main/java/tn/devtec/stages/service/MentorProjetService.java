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
import tn.devtec.stages.entity.*;
import tn.devtec.stages.repository.*;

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

    @Transactional(readOnly = true)
    public List<ProjetResponse> listMyProjets(String mentorLogin) {
        Mentor mentor = getMentorOrThrow(mentorLogin);
        return projetStageRepository.findByMentorId(mentor.getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ProjetResponse createProjet(String mentorLogin, CreateProjetRequest req) {
        if (!req.dateFin().isAfter(req.dateDebut())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La date de fin doit être après la date de début.");
        }

        Mentor mentor = getMentorOrThrow(mentorLogin);

        Set<NiveauEtudes> niveaux = new HashSet<>();
        if (req.niveauIds() != null && !req.niveauIds().isEmpty()) {
            niveaux.addAll(niveauEtudesRepository.findAllById(req.niveauIds()));
        }

        ProjetStage projet = ProjetStage.builder()
                .titre(req.titre())
                .dateDebut(req.dateDebut())
                .dateFin(req.dateFin())
                .objectifs(req.objectifs())
                .dateLimiteCandidature(req.dateLimiteCandidature())
                .moisRecrutement(req.moisRecrutement())
                .anneeRecrutement(req.anneeRecrutement())
                .publie(false)
                .mentor(mentor)
                .niveauxRequis(niveaux)
                .build();

        if (req.competences() != null) {
            for (CompetencePoidsRequest cpReq : req.competences()) {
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
        }

        projet = projetStageRepository.save(projet);
        return toResponse(projet);
    }

    @Transactional
    public void deleteProjet(String mentorLogin, Long projetId) {
        ProjetStage projet = getOwnedProjetOrThrow(mentorLogin, projetId);
        if (projet.isPublie()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de supprimer un projet déjà publié.");
        }
        projetStageRepository.delete(projet);
    }

    @Transactional
    public ProjetResponse addTache(String mentorLogin, Long projetId, TacheRequest req) {
        ProjetStage projet = getOwnedProjetOrThrow(mentorLogin, projetId);

        Tache tache = Tache.builder()
                .libelle(req.libelle())
                .statut(req.statut() != null ? req.statut() : StatutTache.A_FAIRE)
                .projet(projet)
                .build();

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