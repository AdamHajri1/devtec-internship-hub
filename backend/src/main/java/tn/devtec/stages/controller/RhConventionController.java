package tn.devtec.stages.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.ConventionResponse;
import tn.devtec.stages.service.ConventionStageService;

import java.util.List;

@RestController
@RequestMapping("/api/rh/conventions")
@RequiredArgsConstructor
public class RhConventionController {

    private final ConventionStageService conventionStageService;

    @GetMapping
    public ResponseEntity<List<ConventionResponse>> listAll() {
        return ResponseEntity.ok(conventionStageService.listAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<ConventionResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(conventionStageService.getById(id));
    }

    @PostMapping("/candidature/{candidatureId}")
    public ResponseEntity<ConventionResponse> generateForCandidature(@PathVariable Long candidatureId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(conventionStageService.generateForCandidature(candidatureId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteConvention(@PathVariable Long id) {
        conventionStageService.deleteConvention(id);
        return ResponseEntity.noContent().build();
    }
}