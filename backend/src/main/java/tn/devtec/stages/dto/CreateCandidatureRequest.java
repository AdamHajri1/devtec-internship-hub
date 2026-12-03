package tn.devtec.stages.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record CreateCandidatureRequest(
        @NotBlank(message = "Le nom est obligatoire") String nomCandidate,
        @NotBlank(message = "Le prénom est obligatoire") String prenom,
        @NotBlank(message = "L'email est obligatoire") @Email(message = "Format d'email invalide") String email,
        String telephone,
        String adresse,
        @NotNull(message = "Le projet est obligatoire") Long projetId,
        @NotNull(message = "Le niveau d'études est obligatoire") Long niveauId,
        List<Long> competenceIds
) {}