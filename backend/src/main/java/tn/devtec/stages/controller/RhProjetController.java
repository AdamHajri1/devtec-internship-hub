package tn.devtec.stages.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.ProjetResponse;
import tn.devtec.stages.service.RhProjetService;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/rh/projets")
@RequiredArgsConstructor
public class RhProjetController {

    private final RhProjetService rhProjetService;

    public record UpdateDateLimiteRequest(@NotNull LocalDate dateLimiteCandidature) {}

    @GetMapping
    public ResponseEntity<List<ProjetResponse>> listAllProjets() {
        return ResponseEntity.ok(rhProjetService.listAllProjets());
    }

    @PatchMapping("/{id}/cloturer")
    public ResponseEntity<ProjetResponse> cloturerProjet(@PathVariable Long id) {
        return ResponseEntity.ok(rhProjetService.cloturerProjet(id));
    }

    @PatchMapping("/{id}/date-limite")
    public ResponseEntity<ProjetResponse> updateDateLimite(
            @PathVariable Long id,
            @Valid @RequestBody UpdateDateLimiteRequest request
    ) {
        return ResponseEntity.ok(rhProjetService.updateDateLimite(id, request.dateLimiteCandidature()));
    }
}
