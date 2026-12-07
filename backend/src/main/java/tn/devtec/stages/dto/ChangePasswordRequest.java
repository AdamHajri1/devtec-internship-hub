package tn.devtec.stages.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(
        @NotBlank(message = "L'ancien mot de passe est obligatoire.")
        String ancienMdp,

        @NotBlank(message = "Le nouveau mot de passe est obligatoire.")
        @Size(min = 8, max = 64, message = "Le nouveau mot de passe doit contenir entre 8 et 64 caractères.")
        @Pattern(
                regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)\\S{8,64}$",
                message = "Le nouveau mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule et un chiffre (sans espace)."
        )
        String nouveauMdp
) {}
