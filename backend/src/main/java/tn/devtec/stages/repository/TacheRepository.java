package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.Tache;
import java.util.List;

public interface TacheRepository extends JpaRepository<Tache, Long> {
    List<Tache> findByProjetId(Long projetId);
}