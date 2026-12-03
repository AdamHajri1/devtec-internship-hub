package tn.devtec.stages.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record CompetencePoidsRequest(
        @NotNull(message = "La compétence est obligatoire") Long competenceId,
        @Min(value = 1, message = "Le poids doit être au moins 1") int poids
) {}