package tn.devtec.stages.dto;

import tn.devtec.stages.entity.StatutTache;

import java.time.LocalDate;
import java.util.List;

public record ProjetResponse(
        Long id,
        String titre,
        LocalDate dateDebut,
        LocalDate dateFin,
        String objectifs,
        LocalDate dateLimiteCandidature,
        Integer moisRecrutement,
        Integer anneeRecrutement,
        boolean publie,
        String mentorNom,
        List<NiveauItem> niveaux,
        List<CompetencePoidsItem> competences,
        List<TacheItem> taches
) {
    public record NiveauItem(Long id, String niveau) {}
    public record CompetencePoidsItem(Long competenceId, String libelle, int poids) {}
    public record TacheItem(Long id, String libelle, StatutTache statut) {}
}