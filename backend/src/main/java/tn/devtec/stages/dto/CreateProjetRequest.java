package tn.devtec.stages.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public record CreateProjetRequest(
        @NotBlank(message = "Le titre du projet est obligatoire.")
        @Size(min = 5, max = 150, message = "Le titre doit contenir entre 5 et 150 caractères.")
        String titre,

        @NotNull(message = "La date de début est obligatoire.")
        LocalDate dateDebut,

        @NotNull(message = "La date de fin est obligatoire.")
        LocalDate dateFin,

        @NotBlank(message = "Les objectifs du stage sont obligatoires.")
        @Size(min = 10, max = 2000, message = "Les objectifs doivent contenir au moins 10 caractères.")
        String objectifs,

        @NotNull(message = "La date limite de candidature est obligatoire.")
        LocalDate dateLimiteCandidature,

        @NotNull(message = "Le mois de recrutement est obligatoire.")
        @Min(value = 1, message = "Mois invalide (1 à 12).")
        @Max(value = 12, message = "Mois invalide (1 à 12).")
        Integer moisRecrutement,

        @NotNull(message = "L'année de recrutement est obligatoire.")
        @Min(value = 2025, message = "Année invalide.")
        @Max(value = 2035, message = "Année invalide.")
        Integer anneeRecrutement,

        @NotNull(message = "Le nombre maximal de stagiaires est obligatoire.")
        @Min(value = 1, message = "Le projet doit accepter au moins 1 stagiaire.")
        @Max(value = 20, message = "Maximum 20 stagiaires par projet.")
        Integer nbStagiairesMax,

        @NotNull(message = "Le score minimal de compatibilité est obligatoire.")
        @Min(value = 1, message = "Le score minimal doit être entre 1% et 100%.")
        @Max(value = 100, message = "Le score minimal doit être entre 1% et 100%.")
        Integer scoreMinimal,

        @NotEmpty(message = "Veuillez cocher au moins un niveau d'études requis.")
        List<Long> niveauIds,

        @NotEmpty(message = "Veuillez ajouter au moins une compétence pondérée pour le tri automatique.")
        List<@Valid CompetencePoidsRequest> competences
) {}
