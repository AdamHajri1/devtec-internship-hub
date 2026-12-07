package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.Candidature;
import tn.devtec.stages.entity.StatutCandidature;
import java.util.List;

public interface CandidatureRepository extends JpaRepository<Candidature, Long> {
    boolean existsByEmailAndProjetId(String email, Long projetId);
    List<Candidature> findByProjetIdOrderByScoreDescDateCandidatureAsc(Long projetId);
    List<Candidature> findAllByOrderByScoreDescDateCandidatureAsc();
    long countByStatut(StatutCandidature statut);
}