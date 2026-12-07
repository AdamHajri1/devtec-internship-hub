package tn.devtec.stages.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.devtec.stages.entity.Mentor;
import java.util.Optional;

public interface MentorRepository extends JpaRepository<Mentor, Long> {
    Optional<Mentor> findByCompteLogin(String login);
    Optional<Mentor> findByCompteId(Long compteId);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCaseAndCompteIdNot(String email, Long compteId);
    boolean existsByTelephone(String telephone);
    boolean existsByTelephoneAndCompteIdNot(String telephone, Long compteId);
}