package tn.devtec.stages.dto;

import jakarta.validation.constraints.NotBlank;
import tn.devtec.stages.entity.StatutTache;

public record TacheRequest(
        @NotBlank(message = "Le libellé de la tâche est obligatoire") String libelle,
        StatutTache statut
) {}