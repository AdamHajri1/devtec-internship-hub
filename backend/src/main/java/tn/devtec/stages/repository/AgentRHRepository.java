package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.AgentRH;
import java.util.Optional;

public interface AgentRHRepository extends JpaRepository<AgentRH, Long> {
    Optional<AgentRH> findByCompteLogin(String login);
}