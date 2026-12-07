package tn.devtec.stages.dto;

import java.util.List;

public record RhMentorResponse(
        Long id,
        Long compteId,
        String login,
        boolean actif,
        String nom,
        String prenom,
        String email,
        String telephone,
        String adresse,
        String specialite,
        long nbProjets,
        long nbStagiaires,
        List<String> projetsTitres
) {}
