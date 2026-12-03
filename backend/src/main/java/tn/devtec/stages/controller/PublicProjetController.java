package tn.devtec.stages.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.devtec.stages.dto.ProjetResponse;
import tn.devtec.stages.service.RhProjetService;

import java.util.List;

@RestController
@RequestMapping("/api/public/projets")
@RequiredArgsConstructor
public class PublicProjetController {

    private final RhProjetService rhProjetService;

    @GetMapping
    public ResponseEntity<List<ProjetResponse>> listPublishedProjets() {
        return ResponseEntity.ok(rhProjetService.listPublishedProjets());
    }
}