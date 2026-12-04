package tn.devtec.stages.dto;

import java.time.LocalDate;

public record ConventionResponse(
        Long id,
        String numero,
        int seq,
        int mois,
        int annee,
        LocalDate dateCreation,
        Long candidatureId,
        String stagiaireNom,
        String stagiairePrenom,
        String stagiaireEmail,
        String stagiaireTelephone,
        String stagiaireAdresse,
        String niveau,
        Long projetId,
        String projetTitre,
        LocalDate dateDebut,
        LocalDate dateFin,
        String objectifs,
        String mentorNom,
        String mentorSpecialite
) {}