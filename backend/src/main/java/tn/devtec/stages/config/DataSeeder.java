package tn.devtec.stages.config;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import tn.devtec.stages.entity.*;
import tn.devtec.stages.repository.CompetenceRepository;
import tn.devtec.stages.repository.CompteRepository;
import tn.devtec.stages.repository.NiveauEtudesRepository;

import java.util.List;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final NiveauEtudesRepository niveauEtudesRepository;
    private final CompetenceRepository competenceRepository;
    private final CompteRepository compteRepository;

    @Override
    public void run(String... args) {
        // 1. Seed the 3 study levels
        for (Niveau niveau : Niveau.values()) {
            if (niveauEtudesRepository.findByNiveau(niveau).isEmpty()) {
                niveauEtudesRepository.save(
                        NiveauEtudes.builder().niveau(niveau).build()
                );
            }
        }

        // 2. Seed initial skills
        List<String> competences = List.of(
                "Java", "Spring Boot", "React", "SQL",
                "Python", "Oracle", "API REST", "UI/UX", "Développement Mobile"
        );
        for (String libelle : competences) {
            if (competenceRepository.findByLibelleIgnoreCase(libelle).isEmpty()) {
                competenceRepository.save(
                        Competence.builder().libelle(libelle).build()
                );
            }
        }

        // 3. Seed default Admin account
        if (!compteRepository.existsByLogin("admin")) {
            BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
            Compte admin = Compte.builder()
                    .login("admin")
                    .mdp(encoder.encode("admin123"))
                    .role(Role.ADMIN)
                    .actif(true)
                    .build();
            compteRepository.save(admin);
        }
    }
}