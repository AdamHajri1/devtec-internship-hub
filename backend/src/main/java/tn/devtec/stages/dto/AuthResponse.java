package tn.devtec.stages.dto;

import tn.devtec.stages.entity.Role;

public record AuthResponse(
        String token,
        String login,
        Role role
) {}