package tn.devtec.stages.dto;

import tn.devtec.stages.entity.StatutCandidature;

import java.time.LocalDateTime;
import java.util.List;

public record CandidatureResponse(
        Long id,
        String nomCandidate,
        String prenom,
        String email,
        String telephone,
        String adresse,
        LocalDateTime dateCandidature,
        StatutCandidature statut,
        int score,
        Long projetId,
        String projetTitre,
        String niveau,
        List<String> competences
) {}