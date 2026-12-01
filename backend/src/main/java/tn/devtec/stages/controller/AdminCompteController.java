package tn.devtec.stages.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.CompteResponse;
import tn.devtec.stages.dto.CreateCompteRequest;
import tn.devtec.stages.service.AdminCompteService;

import java.util.List;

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

    @PatchMapping("/{id}/toggle")
    public ResponseEntity<CompteResponse> toggleActif(@PathVariable Long id) {
        return ResponseEntity.ok(adminCompteService.toggleActif(id));
    }
}