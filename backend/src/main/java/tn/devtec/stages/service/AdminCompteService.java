package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.ChangePasswordRequest;
import tn.devtec.stages.dto.CompteResponse;
import tn.devtec.stages.dto.CreateCompteRequest;
import tn.devtec.stages.dto.UpdateCompteRequest;
import tn.devtec.stages.entity.*;
import tn.devtec.stages.repository.AgentRHRepository;
import tn.devtec.stages.repository.CompteRepository;
import tn.devtec.stages.repository.MentorRepository;
import tn.devtec.stages.repository.ProjetStageRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminCompteService {

    private final CompteRepository compteRepository;
    private final AgentRHRepository agentRHRepository;
    private final MentorRepository mentorRepository;
    private final ProjetStageRepository projetStageRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public CompteResponse createCompte(CreateCompteRequest req) {
        String cleanLogin = req.login().trim();
        String cleanNom = req.nom().trim().replaceAll("\\s+", " ");
        String cleanPrenom = req.prenom().trim().replaceAll("\\s+", " ");
        String cleanEmail = req.email().trim().toLowerCase();
        String cleanTel = req.telephone().trim();
        String cleanAdresse = (req.adresse() != null && !req.adresse().isBlank())
                ? req.adresse().trim().replaceAll("\\s+", " ")
                : null;
        String cleanSpecialite = (req.specialite() != null && !req.specialite().isBlank())
                ? req.specialite().trim().replaceAll("\\s+", " ")
                : null;

        if (req.role() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de créer un autre compte ADMIN.");
        }

        if (req.mdp().equalsIgnoreCase(cleanLogin)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le mot de passe ne doit pas être identique au login."
            );
        }

        validateCommonFields(cleanTel, cleanAdresse, req.role(), cleanSpecialite);

        if (compteRepository.existsByLoginIgnoreCase(cleanLogin)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ce login existe déjà.");
        }

        if (agentRHRepository.existsByEmailIgnoreCase(cleanEmail)
                || mentorRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cet email est déjà utilisé par un autre utilisateur."
            );
        }

        if (agentRHRepository.existsByTelephone(cleanTel)
                || mentorRepository.existsByTelephone(cleanTel)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Ce numéro de téléphone est déjà associé à un autre utilisateur."
            );
        }

        Compte compte = Compte.builder()
                .login(cleanLogin)
                .mdp(passwordEncoder.encode(req.mdp()))
                .role(req.role())
                .actif(true)
                .build();
        compte = compteRepository.save(compte);

        if (req.role() == Role.RH) {
            AgentRH rh = AgentRH.builder()
                    .nom(cleanNom)
                    .prenom(cleanPrenom)
                    .email(cleanEmail)
                    .telephone(cleanTel)
                    .adresse(cleanAdresse)
                    .compte(compte)
                    .build();
            agentRHRepository.save(rh);
        } else if (req.role() == Role.MENTOR) {
            Mentor mentor = Mentor.builder()
                    .nom(cleanNom)
                    .prenom(cleanPrenom)
                    .specialite(cleanSpecialite)
                    .email(cleanEmail)
                    .telephone(cleanTel)
                    .adresse(cleanAdresse)
                    .compte(compte)
                    .build();
            mentorRepository.save(mentor);
        }

        return toResponse(compte);
    }

    @Transactional
    public CompteResponse updateCompte(Long compteId, UpdateCompteRequest req) {
        Compte compte = compteRepository.findById(compteId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Compte introuvable."));

        if (compte.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de modifier le compte ADMIN principal.");
        }

        String cleanLogin = req.login().trim();
        String cleanNom = req.nom().trim().replaceAll("\\s+", " ");
        String cleanPrenom = req.prenom().trim().replaceAll("\\s+", " ");
        String cleanEmail = req.email().trim().toLowerCase();
        String cleanTel = req.telephone().trim();
        String cleanAdresse = (req.adresse() != null && !req.adresse().isBlank())
                ? req.adresse().trim().replaceAll("\\s+", " ")
                : null;
        String cleanSpecialite = (req.specialite() != null && !req.specialite().isBlank())
                ? req.specialite().trim().replaceAll("\\s+", " ")
                : null;

        boolean hasNewPassword = req.mdp() != null && !req.mdp().isEmpty();
        if (hasNewPassword && req.mdp().equalsIgnoreCase(cleanLogin)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le mot de passe ne doit pas être identique au login."
            );
        }

        validateCommonFields(cleanTel, cleanAdresse, compte.getRole(), cleanSpecialite);

        if (compteRepository.existsByLoginIgnoreCaseAndIdNot(cleanLogin, compteId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ce login existe déjà.");
        }

        if (agentRHRepository.existsByEmailIgnoreCaseAndCompteIdNot(cleanEmail, compteId)
                || mentorRepository.existsByEmailIgnoreCaseAndCompteIdNot(cleanEmail, compteId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cet email est déjà utilisé par un autre utilisateur."
            );
        }

        if (agentRHRepository.existsByTelephoneAndCompteIdNot(cleanTel, compteId)
                || mentorRepository.existsByTelephoneAndCompteIdNot(cleanTel, compteId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Ce numéro de téléphone est déjà associé à un autre utilisateur."
            );
        }

        compte.setLogin(cleanLogin);
        if (hasNewPassword) {
            compte.setMdp(passwordEncoder.encode(req.mdp()));
        }
        compte = compteRepository.save(compte);

        if (compte.getRole() == Role.RH) {
            Compte savedCompte = compte;
            AgentRH rh = agentRHRepository.findByCompteId(compteId)
                    .orElseGet(() -> AgentRH.builder().compte(savedCompte).build());
            rh.setNom(cleanNom);
            rh.setPrenom(cleanPrenom);
            rh.setEmail(cleanEmail);
            rh.setTelephone(cleanTel);
            rh.setAdresse(cleanAdresse);
            agentRHRepository.save(rh);
        } else if (compte.getRole() == Role.MENTOR) {
            Compte savedCompte = compte;
            Mentor mentor = mentorRepository.findByCompteId(compteId)
                    .orElseGet(() -> Mentor.builder().compte(savedCompte).build());
            mentor.setNom(cleanNom);
            mentor.setPrenom(cleanPrenom);
            mentor.setEmail(cleanEmail);
            mentor.setTelephone(cleanTel);
            mentor.setAdresse(cleanAdresse);
            mentor.setSpecialite(cleanSpecialite);
            mentorRepository.save(mentor);
        }

        return toResponse(compte);
    }

    @Transactional
    public void deleteCompte(Long compteId) {
        Compte compte = compteRepository.findById(compteId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Compte introuvable."));

        if (compte.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de supprimer le compte ADMIN.");
        }

        if (compte.getRole() == Role.MENTOR) {
            Mentor mentor = mentorRepository.findByCompteId(compteId).orElse(null);
            if (mentor != null) {
                long nbProjets = projetStageRepository.countByMentorId(mentor.getId());
                if (nbProjets > 0) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Suppression impossible : ce mentor encadre déjà " + nbProjets
                                    + " projet(s) de stage. Veuillez désactiver son compte à la place."
                    );
                }
                mentorRepository.delete(mentor);
                mentorRepository.flush();
            }
        } else if (compte.getRole() == Role.RH) {
            agentRHRepository.findByCompteId(compteId).ifPresent(rh -> {
                agentRHRepository.delete(rh);
                agentRHRepository.flush();
            });
        }

        compteRepository.delete(compte);
    }

    public List<CompteResponse> listComptes() {
        return compteRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CompteResponse toggleActif(Long compteId) {
        Compte compte = compteRepository.findById(compteId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Compte introuvable."));

        if (compte.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de désactiver le compte ADMIN.");
        }

        compte.setActif(!compte.isActif());
        compte = compteRepository.save(compte);
        return toResponse(compte);
    }

    @Transactional
    public void changeOwnPassword(String login, ChangePasswordRequest req) {
        Compte compte = compteRepository.findByLogin(login)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Compte introuvable."));

        if (!passwordEncoder.matches(req.ancienMdp(), compte.getMdp())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "L'ancien mot de passe est incorrect.");
        }

        if (req.nouveauMdp().equalsIgnoreCase(compte.getLogin())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le nouveau mot de passe ne doit pas être identique au login."
            );
        }

        if (passwordEncoder.matches(req.nouveauMdp(), compte.getMdp())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le nouveau mot de passe doit être différent de l'ancien mot de passe."
            );
        }

        compte.setMdp(passwordEncoder.encode(req.nouveauMdp()));
        compteRepository.save(compte);
    }

    private void validateCommonFields(String cleanTel, String cleanAdresse, Role role, String cleanSpecialite) {
        if (cleanTel.chars().distinct().count() == 1 && cleanTel.startsWith("0")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Numéro de téléphone invalide.");
        }

        if (cleanAdresse != null && cleanAdresse.length() < 3) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "L'adresse doit contenir au moins 3 caractères (ou rester vide)."
            );
        }

        if (role == Role.MENTOR) {
            if (cleanSpecialite == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "La spécialité est obligatoire pour un Mentor."
                );
            }
            long letterCount = cleanSpecialite.chars().filter(Character::isLetter).count();
            if (cleanSpecialite.length() < 2 || letterCount < 2) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "La spécialité doit contenir au moins 2 lettres valides."
                );
            }
        }
    }

    private CompteResponse toResponse(Compte compte) {
        if (compte.getRole() == Role.RH) {
            AgentRH rh = agentRHRepository.findByCompteId(compte.getId()).orElse(null);
            if (rh != null) {
                return new CompteResponse(
                        compte.getId(), compte.getLogin(), compte.getRole(), compte.isActif(),
                        rh.getNom(), rh.getPrenom(), rh.getEmail(), rh.getTelephone(), rh.getAdresse(), null, 0L
                );
            }
        } else if (compte.getRole() == Role.MENTOR) {
            Mentor m = mentorRepository.findByCompteId(compte.getId()).orElse(null);
            if (m != null) {
                long nbProjets = projetStageRepository.countByMentorId(m.getId());
                return new CompteResponse(
                        compte.getId(), compte.getLogin(), compte.getRole(), compte.isActif(),
                        m.getNom(), m.getPrenom(), m.getEmail(), m.getTelephone(), m.getAdresse(), m.getSpecialite(), nbProjets
                );
            }
        }
        return new CompteResponse(
                compte.getId(), compte.getLogin(), compte.getRole(), compte.isActif(),
                null, null, null, null, null, null, 0L
        );
    }
}
