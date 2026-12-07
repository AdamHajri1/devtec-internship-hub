package tn.devtec.stages.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.CandidatureResponse;
import tn.devtec.stages.dto.UpdateStagiaireRequest;
import tn.devtec.stages.entity.StatutCandidature;
import tn.devtec.stages.service.CandidatureService;

import java.util.List;

@RestController
@RequestMapping("/api/rh/candidatures")
@RequiredArgsConstructor
public class RhCandidatureController {

    private final CandidatureService candidatureService;

    public record UpdateCandidatureStatutRequest(@NotNull StatutCandidature statut) {}

    @GetMapping
    public ResponseEntity<List<CandidatureResponse>> listCandidatures(
            @RequestParam(required = false) Long projetId
    ) {
        return ResponseEntity.ok(candidatureService.listForRh(projetId));
    }

    @PatchMapping("/{id}/statut")
    public ResponseEntity<CandidatureResponse> updateStatut(
            @PathVariable Long id,
            @Valid @RequestBody UpdateCandidatureStatutRequest request
    ) {
        return ResponseEntity.ok(candidatureService.updateStatut(id, request.statut()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CandidatureResponse> updateStagiaireInfo(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStagiaireRequest request
    ) {
        return ResponseEntity.ok(candidatureService.updateStagiaireInfo(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCandidature(@PathVariable Long id) {
        candidatureService.deleteCandidature(id);
        return ResponseEntity.noContent().build();
    }
}
