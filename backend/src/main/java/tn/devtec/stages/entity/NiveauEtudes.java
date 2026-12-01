package tn.devtec.stages.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "niveau_etudes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class NiveauEtudes {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, unique = true)
    private Niveau niveau;
}