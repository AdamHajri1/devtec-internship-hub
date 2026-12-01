package tn.devtec.stages.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import tn.devtec.stages.entity.Role;

public record CreateCompteRequest(
        @NotBlank(message = "Le login est obligatoire") String login,
        @NotBlank(message = "Le mot de passe est obligatoire") String mdp,
        @NotNull(message = "Le rôle est obligatoire") Role role,
        @NotBlank(message = "Le nom est obligatoire") String nom,
        @NotBlank(message = "Le prénom est obligatoire") String prenom,
        @NotBlank(message = "L'email est obligatoire") @Email(message = "Email invalide") String email,
        String telephone,
        String adresse,
        String specialite
) {}