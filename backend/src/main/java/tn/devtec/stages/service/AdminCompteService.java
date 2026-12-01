package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.CompteResponse;
import tn.devtec.stages.dto.CreateCompteRequest;
import tn.devtec.stages.entity.*;
import tn.devtec.stages.repository.AgentRHRepository;
import tn.devtec.stages.repository.CompteRepository;
import tn.devtec.stages.repository.MentorRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminCompteService {

    private final CompteRepository compteRepository;
    private final AgentRHRepository agentRHRepository;
    private final MentorRepository mentorRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public CompteResponse createCompte(CreateCompteRequest req) {
        if (compteRepository.existsByLogin(req.login())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ce login existe déjà.");
        }
        if (req.role() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de créer un autre compte ADMIN.");
        }
        if (req.role() == Role.MENTOR && (req.specialite() == null || req.specialite().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La spécialité est obligatoire pour un Mentor.");
        }

        Compte compte = Compte.builder()
                .login(req.login())
                .mdp(passwordEncoder.encode(req.mdp()))
                .role(req.role())
                .actif(true)
                .build();
        compte = compteRepository.save(compte);

        if (req.role() == Role.RH) {
            AgentRH rh = AgentRH.builder()
                    .nom(req.nom())
                    .prenom(req.prenom())
                    .email(req.email())
                    .telephone(req.telephone())
                    .adresse(req.adresse())
                    .compte(compte)
                    .build();
            agentRHRepository.save(rh);
        } else if (req.role() == Role.MENTOR) {
            Mentor mentor = Mentor.builder()
                    .nom(req.nom())
                    .prenom(req.prenom())
                    .specialite(req.specialite())
                    .email(req.email())
                    .telephone(req.telephone())
                    .adresse(req.adresse())
                    .compte(compte)
                    .build();
            mentorRepository.save(mentor);
        }

        return toResponse(compte);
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

    private CompteResponse toResponse(Compte compte) {
        if (compte.getRole() == Role.RH) {
            AgentRH rh = agentRHRepository.findByCompteLogin(compte.getLogin()).orElse(null);
            if (rh != null) {
                return new CompteResponse(
                        compte.getId(), compte.getLogin(), compte.getRole(), compte.isActif(),
                        rh.getNom(), rh.getPrenom(), rh.getEmail(), rh.getTelephone(), rh.getAdresse(), null
                );
            }
        } else if (compte.getRole() == Role.MENTOR) {
            Mentor m = mentorRepository.findByCompteLogin(compte.getLogin()).orElse(null);
            if (m != null) {
                return new CompteResponse(
                        compte.getId(), compte.getLogin(), compte.getRole(), compte.isActif(),
                        m.getNom(), m.getPrenom(), m.getEmail(), m.getTelephone(), m.getAdresse(), m.getSpecialite()
                );
            }
        }
        return new CompteResponse(
                compte.getId(), compte.getLogin(), compte.getRole(), compte.isActif(),
                null, null, null, null, null, null
        );
    }
}