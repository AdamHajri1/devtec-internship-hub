package tn.devtec.stages.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.devtec.stages.dto.RhStatsResponse;
import tn.devtec.stages.service.RhStatsService;

@RestController
@RequestMapping("/api/rh/stats")
@RequiredArgsConstructor
public class RhStatsController {

    private final RhStatsService rhStatsService;

    @GetMapping
    public ResponseEntity<RhStatsResponse> getStats() {
        return ResponseEntity.ok(rhStatsService.getStats());
    }
}