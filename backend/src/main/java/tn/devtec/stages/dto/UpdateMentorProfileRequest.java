package tn.devtec.stages.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateMentorProfileRequest(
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
                message = "Format d'adresse email invalide."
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

        @NotBlank(message = "La spécialité est obligatoire.")
        @Size(min = 2, max = 80, message = "La spécialité doit contenir entre 2 et 80 caractères.")
        String specialite
) {}
