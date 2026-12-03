package tn.devtec.stages.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

public record CreateProjetRequest(
        @NotBlank(message = "Le titre est obligatoire") String titre,
        @NotNull(message = "La date de début est obligatoire") LocalDate dateDebut,
        @NotNull(message = "La date de fin est obligatoire") LocalDate dateFin,
        @NotBlank(message = "Les objectifs sont obligatoires") String objectifs,
        LocalDate dateLimiteCandidature,
        @NotNull(message = "Le mois de recrutement est obligatoire") Integer moisRecrutement,
        @NotNull(message = "L'année de recrutement est obligatoire") Integer anneeRecrutement,
        List<Long> niveauIds,
        List<@Valid CompetencePoidsRequest> competences
) {}