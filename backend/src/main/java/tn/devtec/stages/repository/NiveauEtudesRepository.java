package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.Niveau;
import tn.devtec.stages.entity.NiveauEtudes;
import java.util.Optional;

public interface NiveauEtudesRepository extends JpaRepository<NiveauEtudes, Long> {
    Optional<NiveauEtudes> findByNiveau(Niveau niveau);
}