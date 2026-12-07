package tn.devtec.stages.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.ChangePasswordRequest;
import tn.devtec.stages.dto.CompteResponse;
import tn.devtec.stages.dto.CreateCompteRequest;
import tn.devtec.stages.dto.UpdateCompteRequest;
import tn.devtec.stages.service.AdminCompteService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/comptes")
@RequiredArgsConstructor
public class AdminCompteController {

    private final AdminCompteService adminCompteService;

    @GetMapping
    public ResponseEntity<List<CompteResponse>> listComptes() {
        return ResponseEntity.ok(adminCompteService.listComptes());
    }

    @PostMapping
    public ResponseEntity<CompteResponse> createCompte(@Valid @RequestBody CreateCompteRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminCompteService.createCompte(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CompteResponse> updateCompte(
            @PathVariable Long id,
            @Valid @RequestBody UpdateCompteRequest request
    ) {
        return ResponseEntity.ok(adminCompteService.updateCompte(id, request));
    }

    @PatchMapping("/{id}/toggle")
    public ResponseEntity<CompteResponse> toggleActif(@PathVariable Long id) {
        return ResponseEntity.ok(adminCompteService.toggleActif(id));
    }

    @PatchMapping("/me/password")
    public ResponseEntity<Map<String, String>> changeOwnPassword(
            Authentication authentication,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        adminCompteService.changeOwnPassword(authentication.getName(), request);
        return ResponseEntity.ok(Map.of("message", "Votre mot de passe administrateur a été mis à jour avec succès."));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCompte(@PathVariable Long id) {
        adminCompteService.deleteCompte(id);
        return ResponseEntity.noContent().build();
    }
}
