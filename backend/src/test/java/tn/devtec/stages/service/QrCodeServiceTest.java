package tn.devtec.stages.service;

import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;

import static org.junit.jupiter.api.Assertions.*;

class QrCodeServiceTest {

    private final QrCodeService qrCodeService = new QrCodeService();

    @Test
    void shouldGenerateValidStyledPngQrCodeWithExactDimensions() throws Exception {
        String content = "DEVTEC - PASS STAGIAIRE\nStagiaire: Youssef Ben Ali\nStage: Plateforme Stages";
        byte[] pngBytes = qrCodeService.generateStyledQrCodePng(content, 320);

        assertNotNull(pngBytes);
        assertTrue(pngBytes.length > 500, "L'image PNG générée ne doit pas être vide.");

        BufferedImage img = ImageIO.read(new ByteArrayInputStream(pngBytes));
        assertNotNull(img, "Les octets doivent correspondre à une image PNG valide.");
        assertEquals(320, img.getWidth());
        assertEquals(320, img.getHeight());
    }
}
