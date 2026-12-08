package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.TacheModele;

import java.util.List;
import java.util.Optional;

public interface TacheModeleRepository extends JpaRepository<TacheModele, Long> {
    Optional<TacheModele> findByLibelleIgnoreCase(String libelle);
    List<TacheModele> findAllByOrderByLibelleAsc();
}
