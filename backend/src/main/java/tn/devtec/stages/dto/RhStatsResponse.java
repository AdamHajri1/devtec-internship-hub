package tn.devtec.stages.dto;

public record RhStatsResponse(
        long totalProjets,
        long projetsPublies,
        long candidaturesEnAttente,
        long stagiairesAcceptes,
        long conventionsGenerees,
        long totalMentors
) {}
