package tn.devtec.stages.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.devtec.stages.repository.CompetenceRepository;
import tn.devtec.stages.repository.NiveauEtudesRepository;

import java.util.List;

@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class ReferenceController {

    private final NiveauEtudesRepository niveauEtudesRepository;
    private final CompetenceRepository competenceRepository;

    public record NiveauItem(Long id, Object niveau) {}
    public record CompetenceItem(Long id, String libelle) {}

    @GetMapping("/niveaux")
    public ResponseEntity<List<NiveauItem>> listNiveaux() {
        List<NiveauItem> result = niveauEtudesRepository.findAll().stream()
                .map(n -> new NiveauItem(n.getId(), n.getNiveau()))
                .toList();
        return ResponseEntity.ok(result);
    }

    @GetMapping("/competences")
    public ResponseEntity<List<CompetenceItem>> listCompetences() {
        List<CompetenceItem> result = competenceRepository.findAll().stream()
                .map(c -> new CompetenceItem(c.getId(), c.getLibelle()))
                .toList();
        return ResponseEntity.ok(result);
    }
}