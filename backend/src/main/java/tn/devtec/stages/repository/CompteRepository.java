package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.Compte;
import java.util.Optional;

public interface CompteRepository extends JpaRepository<Compte, Long> {
    Optional<Compte> findByLogin(String login);
    boolean existsByLogin(String login);
}