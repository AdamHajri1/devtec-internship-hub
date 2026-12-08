package tn.devtec.stages.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.ProjetResponse;
import tn.devtec.stages.service.RhProjetService;

import java.util.List;

@RestController
@RequestMapping("/api/rh/projets")
@RequiredArgsConstructor
public class RhProjetController {

    private final RhProjetService rhProjetService;

    @GetMapping
    public ResponseEntity<List<ProjetResponse>> listAllProjets() {
        return ResponseEntity.ok(rhProjetService.listAllProjets());
    }

    @PatchMapping("/{id}/cloturer")
    public ResponseEntity<ProjetResponse> cloturerProjet(@PathVariable Long id) {
        return ResponseEntity.ok(rhProjetService.cloturerProjet(id));
    }
}
