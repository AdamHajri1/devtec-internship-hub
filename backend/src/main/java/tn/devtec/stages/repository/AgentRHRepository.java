package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.AgentRH;
import java.util.Optional;

public interface AgentRHRepository extends JpaRepository<AgentRH, Long> {
    Optional<AgentRH> findByCompteLogin(String login);
    Optional<AgentRH> findByCompteId(Long compteId);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCaseAndCompteIdNot(String email, Long compteId);
    boolean existsByTelephone(String telephone);
    boolean existsByTelephoneAndCompteIdNot(String telephone, Long compteId);
}