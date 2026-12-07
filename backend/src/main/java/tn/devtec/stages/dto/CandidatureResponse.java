package tn.devtec.stages.dto;

import tn.devtec.stages.entity.StatutCandidature;

import java.time.LocalDate;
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
        String mentorNom,
        LocalDate dateDebut,
        LocalDate dateFin,
        int totalTaches,
        int tachesTerminees,
        String niveau,
        List<String> competences
) {}
