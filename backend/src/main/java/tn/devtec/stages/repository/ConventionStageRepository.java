package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.devtec.stages.entity.ConventionStage;

public interface ConventionStageRepository extends JpaRepository<ConventionStage, Long> {
    boolean existsByCandidatureId(Long candidatureId);

    @Query("SELECT COALESCE(MAX(c.seq), 0) FROM ConventionStage c WHERE c.mois = :mois AND c.annee = :annee")
    int findMaxSeq(@Param("mois") int mois, @Param("annee") int annee);
}