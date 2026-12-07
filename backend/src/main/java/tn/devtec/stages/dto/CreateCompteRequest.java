package tn.devtec.stages.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import tn.devtec.stages.entity.Role;

public record CreateCompteRequest(
        @NotBlank(message = "Le login est obligatoire.")
        @Size(min = 3, max = 30, message = "Le login doit contenir entre 3 et 30 caractères.")
        @Pattern(
                regexp = "^[a-zA-Z][a-zA-Z0-9._-]{2,29}$",
                message = "Le login doit commencer par une lettre et ne contenir que des lettres, chiffres, '.', '_' ou '-'."
        )
        String login,

        @NotBlank(message = "Le mot de passe est obligatoire.")
        @Size(min = 8, max = 64, message = "Le mot de passe doit contenir entre 8 et 64 caractères.")
        @Pattern(
                regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)\\S{8,64}$",
                message = "Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule et un chiffre (sans espace)."
        )
        String mdp,

        @NotNull(message = "Le rôle est obligatoire.")
        Role role,

        @NotBlank(message = "Le nom est obligatoire.")
        @Size(min = 2, max = 50, message = "Le nom doit contenir entre 2 et 50 caractères.")
        @Pattern(
                regexp = "^\\s*[\\p{L}]+([ '-][\\p{L}]+)*\\s*$",
                message = "Le nom ne doit contenir que des lettres, espaces, tirets ou apostrophes."
        )
        String nom,

        @NotBlank(message = "Le prénom est obligatoire.")
        @Size(min = 2, max = 50, message = "Le prénom doit contenir entre 2 et 50 caractères.")
        @Pattern(
                regexp = "^\\s*[\\p{L}]+([ '-][\\p{L}]+)*\\s*$",
                message = "Le prénom ne doit contenir que des lettres, espaces, tirets ou apostrophes."
        )
        String prenom,

        @NotBlank(message = "L'email est obligatoire.")
        @Size(max = 100, message = "L'email ne doit pas dépasser 100 caractères.")
        @Email(
                regexp = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$",
                message = "Format d'adresse email invalide (ex: prenom.nom@devtec.tn)."
        )
        String email,

        @NotBlank(message = "Le numéro de téléphone est obligatoire.")
        @Pattern(
                regexp = "^\\d{8}$",
                message = "Le numéro de téléphone doit contenir exactement 8 chiffres."
        )
        String telephone,

        @Size(max = 150, message = "L'adresse ne doit pas dépasser 150 caractères.")
        String adresse,

        @Size(max = 80, message = "La spécialité ne doit pas dépasser 80 caractères.")
        String specialite
) {}
