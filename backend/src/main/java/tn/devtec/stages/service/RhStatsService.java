package tn.devtec.stages.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.devtec.stages.dto.RhStatsResponse;
import tn.devtec.stages.entity.StatutCandidature;
import tn.devtec.stages.repository.CandidatureRepository;
import tn.devtec.stages.repository.ConventionStageRepository;
import tn.devtec.stages.repository.MentorRepository;
import tn.devtec.stages.repository.ProjetStageRepository;

@Service
@RequiredArgsConstructor
public class RhStatsService {

    private final ProjetStageRepository projetStageRepository;
    private final CandidatureRepository candidatureRepository;
    private final ConventionStageRepository conventionStageRepository;
    private final MentorRepository mentorRepository;

    @Transactional(readOnly = true)
    public RhStatsResponse getStats() {
        return new RhStatsResponse(
                projetStageRepository.count(),
                projetStageRepository.countByPublieTrue(),
                candidatureRepository.countByStatut(StatutCandidature.EN_ATTENTE),
                candidatureRepository.countByStatut(StatutCandidature.ACCEPTEE),
                conventionStageRepository.count(),
                mentorRepository.count()
        );
    }
}
