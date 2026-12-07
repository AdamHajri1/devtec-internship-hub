package tn.devtec.stages.dto;

import tn.devtec.stages.entity.Role;

public record CompteResponse(
        Long id,
        String login,
        Role role,
        boolean actif,
        String nom,
        String prenom,
        String email,
        String telephone,
        String adresse,
        String specialite,
        long nbProjets
) {}
