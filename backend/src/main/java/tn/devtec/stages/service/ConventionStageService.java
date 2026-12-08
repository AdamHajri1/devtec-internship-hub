package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.ConventionResponse;
import tn.devtec.stages.entity.Candidature;
import tn.devtec.stages.entity.ConventionStage;
import tn.devtec.stages.entity.Mentor;
import tn.devtec.stages.entity.ProjetStage;
import tn.devtec.stages.entity.StatutCandidature;
import tn.devtec.stages.repository.CandidatureRepository;
import tn.devtec.stages.repository.ConventionStageRepository;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ConventionStageService {

    private final ConventionStageRepository conventionStageRepository;
    private final CandidatureRepository candidatureRepository;
    private final SelectionAutomatiqueService selectionAutomatiqueService;

    @Transactional
    public ConventionResponse generateForCandidature(Long candidatureId) {
        Candidature candidature = candidatureRepository.findById(candidatureId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Candidature introuvable."));

        if (candidature.getStatut() != StatutCandidature.ACCEPTEE) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Seule une candidature acceptée peut générer une convention de stage."
            );
        }

        if (conventionStageRepository.existsByCandidatureId(candidatureId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Une convention de stage existe déjà pour cette candidature."
            );
        }

        LocalDate today = LocalDate.now();
        int mois = today.getMonthValue();
        int annee = today.getYear();
        int nextSeq = conventionStageRepository.findMaxSeq(mois, annee) + 1;
        String numero = String.format("CONV-%04d-%02d-%03d", annee, mois, nextSeq);

        ConventionStage convention = ConventionStage.builder()
                .numero(numero)
                .seq(nextSeq)
                .mois(mois)
                .annee(annee)
                .dateCreation(today)
                .candidature(candidature)
                .build();

        convention = conventionStageRepository.save(convention);
        return toResponse(convention);
    }

    @Transactional(readOnly = true)
    public List<ConventionResponse> listAll() {
        return conventionStageRepository
                .findAll(Sort.by(Sort.Direction.DESC, "annee", "mois", "seq"))
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ConventionResponse getById(Long id) {
        ConventionStage convention = conventionStageRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Convention introuvable."));
        return toResponse(convention);
    }

    @Transactional
    public void deleteConvention(Long id) {
        ConventionStage convention = conventionStageRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Convention introuvable."));
        conventionStageRepository.delete(convention);
        conventionStageRepository.flush();
        selectionAutomatiqueService.executerSelectionGlobale();
    }

    private ConventionResponse toResponse(ConventionStage conv) {
        Candidature c = conv.getCandidature();
        ProjetStage p = c.getProjet();
        Mentor m = p.getMentor();

        return new ConventionResponse(
                conv.getId(),
                conv.getNumero(),
                conv.getSeq(),
                conv.getMois(),
                conv.getAnnee(),
                conv.getDateCreation(),
                c.getId(),
                c.getNomCandidate(),
                c.getPrenom(),
                c.getEmail(),
                c.getTelephone(),
                c.getAdresse(),
                String.valueOf(c.getNiveauEtudes().getNiveau()),
                p.getId(),
                p.getTitre(),
                p.getDateDebut(),
                p.getDateFin(),
                p.getObjectifs(),
                m.getPrenom() + " " + m.getNom(),
                m.getSpecialite()
        );
    }
}