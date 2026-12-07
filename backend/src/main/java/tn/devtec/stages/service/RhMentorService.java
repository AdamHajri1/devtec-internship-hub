package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.RhMentorResponse;
import tn.devtec.stages.dto.UpdateMentorProfileRequest;
import tn.devtec.stages.entity.Mentor;
import tn.devtec.stages.entity.ProjetStage;
import tn.devtec.stages.entity.StatutCandidature;
import tn.devtec.stages.repository.AgentRHRepository;
import tn.devtec.stages.repository.CandidatureRepository;
import tn.devtec.stages.repository.MentorRepository;
import tn.devtec.stages.repository.ProjetStageRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class RhMentorService {

    private final MentorRepository mentorRepository;
    private final AgentRHRepository agentRHRepository;
    private final ProjetStageRepository projetStageRepository;
    private final CandidatureRepository candidatureRepository;

    @Transactional(readOnly = true)
    public List<RhMentorResponse> listMentors() {
        return mentorRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public RhMentorResponse updateMentorProfile(Long mentorId, UpdateMentorProfileRequest req) {
        Mentor mentor = mentorRepository.findById(mentorId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mentor introuvable."));

        Long compteId = mentor.getCompte().getId();
        String cleanNom = req.nom().trim().replaceAll("\\s+", " ");
        String cleanPrenom = req.prenom().trim().replaceAll("\\s+", " ");
        String cleanEmail = req.email().trim().toLowerCase();
        String cleanTel = req.telephone().trim();
        String cleanAdresse = (req.adresse() != null && !req.adresse().isBlank())
                ? req.adresse().trim().replaceAll("\\s+", " ")
                : null;
        String cleanSpec = req.specialite().trim().replaceAll("\\s+", " ");

        if (cleanTel.chars().distinct().count() == 1 && cleanTel.startsWith("0")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Numéro de téléphone invalide.");
        }

        if (cleanAdresse != null && cleanAdresse.length() < 3) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "L'adresse doit contenir au moins 3 caractères (ou rester vide)."
            );
        }

        long letterCount = cleanSpec.chars().filter(Character::isLetter).count();
        if (cleanSpec.length() < 2 || letterCount < 2) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La spécialité doit contenir au moins 2 lettres valides."
            );
        }

        if (agentRHRepository.existsByEmailIgnoreCase(cleanEmail)
                || mentorRepository.existsByEmailIgnoreCaseAndCompteIdNot(cleanEmail, compteId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cet email est déjà utilisé par un autre utilisateur."
            );
        }

        if (agentRHRepository.existsByTelephone(cleanTel)
                || mentorRepository.existsByTelephoneAndCompteIdNot(cleanTel, compteId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Ce numéro de téléphone est déjà associé à un autre utilisateur."
            );
        }

        mentor.setNom(cleanNom);
        mentor.setPrenom(cleanPrenom);
        mentor.setEmail(cleanEmail);
        mentor.setTelephone(cleanTel);
        mentor.setAdresse(cleanAdresse);
        mentor.setSpecialite(cleanSpec);

        mentor = mentorRepository.save(mentor);
        return toResponse(mentor);
    }

    private RhMentorResponse toResponse(Mentor m) {
        List<ProjetStage> projets = projetStageRepository.findByMentorId(m.getId());
        List<String> titres = projets.stream()
                .map(ProjetStage::getTitre)
                .toList();
        long nbStagiaires = candidatureRepository.countByProjetMentorIdAndStatut(
                m.getId(), StatutCandidature.ACCEPTEE
        );

        return new RhMentorResponse(
                m.getId(),
                m.getCompte().getId(),
                m.getCompte().getLogin(),
                m.getCompte().isActif(),
                m.getNom(),
                m.getPrenom(),
                m.getEmail(),
                m.getTelephone(),
                m.getAdresse(),
                m.getSpecialite(),
                projets.size(),
                nbStagiaires,
                titres
        );
    }
}
