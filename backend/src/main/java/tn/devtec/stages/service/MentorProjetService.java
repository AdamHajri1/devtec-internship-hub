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
    private final CandidatureRepository candidatureRepository;
    private final SelectionAutomatiqueService selectionAutomatiqueService;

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
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date de fin doit être strictement postérieure à la date de début."
            );
        }

        if (req.dateLimiteCandidature().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date limite de candidature ne peut pas être dans le passé."
            );
        }

        if (req.dateLimiteCandidature().isAfter(req.dateFin())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date limite de candidature ne doit pas dépasser la date de fin du stage."
            );
        }

        Mentor mentor = getMentorOrThrow(mentorLogin);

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
                .titre(req.titre().trim())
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
                    "La date limite de candidature ne peut pas être dans le passé."
            );
        }

        if (projet.getDateFin() != null && nouvelleDateLimite.isAfter(projet.getDateFin())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date limite ne doit pas dépasser la date de fin du stage (" + projet.getDateFin() + ")."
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

    @Transactional
    public ProjetResponse addTache(String mentorLogin, Long projetId, TacheRequest req) {
        ProjetStage projet = getOwnedProjetOrThrow(mentorLogin, projetId);

        Tache tache = Tache.builder()
                .libelle(req.libelle().trim())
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
