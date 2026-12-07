package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.Candidature;
import tn.devtec.stages.entity.StatutCandidature;
import java.util.List;

public interface CandidatureRepository extends JpaRepository<Candidature, Long> {
    boolean existsByEmailAndProjetId(String email, Long projetId);
    boolean existsByEmailAndProjetIdAndIdNot(String email, Long projetId, Long id);
    List<Candidature> findByProjetIdOrderByScoreDescDateCandidatureAsc(Long projetId);
    List<Candidature> findAllByOrderByScoreDescDateCandidatureAsc();
    long countByStatut(StatutCandidature statut);
    long countByProjetId(Long projetId);
    long countByProjetMentorIdAndStatut(Long mentorId, StatutCandidature statut);
}