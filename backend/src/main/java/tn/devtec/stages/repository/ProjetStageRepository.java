package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.ProjetStage;
import java.time.LocalDate;
import java.util.List;

public interface ProjetStageRepository extends JpaRepository<ProjetStage, Long> {
    List<ProjetStage> findByMentorId(Long mentorId);
    long countByMentorId(Long mentorId);
    List<ProjetStage> findByClotureTrue();
    List<ProjetStage> findByPublieTrueAndClotureFalseAndDateLimiteCandidatureGreaterThanEqual(LocalDate date);
    
    long countByPublieTrue();
}