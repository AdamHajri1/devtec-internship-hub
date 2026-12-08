package tn.devtec.stages.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.EnumMap;
import java.util.Map;

@Service
public class QrCodeService {

    /**
     * Génère un code QR PNG haute résolution, stylisé aux couleurs DevTec
     * (dégradé bleu nuit -> indigo -> émeraude sur fond blanc épuré),
     * avec coins arrondis et contraste élevé pour un scan instantané.
     */
    public byte[] generateStyledQrCodePng(String content, int size) throws WriterException, IOException {
        Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
        hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");
        hints.put(EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M);
        hints.put(EncodeHintType.MARGIN, 1);

        QRCodeWriter writer = new QRCodeWriter();
        BitMatrix matrix = writer.encode(content, BarcodeFormat.QR_CODE, 0, 0, hints);

        int matrixWidth = matrix.getWidth();
        int matrixHeight = matrix.getHeight();
        int outerPadding = Math.max(18, size / 14);
        int drawableSize = size - (outerPadding * 2);
        double moduleSize = (double) drawableSize / Math.max(matrixWidth, matrixHeight);
        double offsetX = (size - matrixWidth * moduleSize) / 2.0;
        double offsetY = (size - matrixHeight * moduleSize) / 2.0;

        BufferedImage image = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = image.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);

            // Fond blanc pur avec cadre arrondi élégant
            g.setColor(Color.WHITE);
            g.fill(new RoundRectangle2D.Double(0, 0, size, size, 28, 28));

            g.setStroke(new BasicStroke(2.5f));
            g.setColor(new Color(226, 232, 240));
            g.draw(new RoundRectangle2D.Double(2, 2, size - 4, size - 4, 26, 26));

            // Dégradé DevTec (Midnight Navy -> Royal Indigo -> Deep Teal)
            GradientPaint devtecGradient = new GradientPaint(
                    0, 0, new Color(11, 20, 55),
                    size, size, new Color(15, 118, 110)
            );

            Color finderInnerColor = new Color(5, 150, 105); // Accent émeraude pour les 3 yeux

            for (int y = 0; y < matrixHeight; y++) {
                for (int x = 0; x < matrixWidth; x++) {
                    if (!matrix.get(x, y)) {
                        continue;
                    }

                    double px = offsetX + x * moduleSize;
                    double py = offsetY + y * moduleSize;

                    if (isFinderInnerEye(x, y, matrixWidth, matrixHeight)) {
                        g.setPaint(finderInnerColor);
                        g.fill(new RoundRectangle2D.Double(
                                px, py, moduleSize + 0.3, moduleSize + 0.3,
                                moduleSize * 0.35, moduleSize * 0.35
                        ));
                    } else if (isFinderPattern(x, y, matrixWidth, matrixHeight)) {
                        g.setPaint(new Color(11, 20, 55));
                        g.fill(new RoundRectangle2D.Double(
                                px, py, moduleSize + 0.35, moduleSize + 0.35,
                                moduleSize * 0.22, moduleSize * 0.22
                        ));
                    } else {
                        g.setPaint(devtecGradient);
                        double gap = moduleSize * 0.08;
                        double w = Math.max(1.0, moduleSize - gap);
                        double arc = moduleSize * 0.42;
                        g.fill(new RoundRectangle2D.Double(px + gap / 2.0, py + gap / 2.0, w, w, arc, arc));
                    }
                }
            }
        } finally {
            g.dispose();
        }

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "PNG", out);
        return out.toByteArray();
    }

    private boolean isFinderPattern(int x, int y, int width, int height) {
        // Avec MARGIN=1, les 3 motifs de repérage (7x7) sont aux coins (1..7)
        boolean topLeft = x >= 1 && x <= 7 && y >= 1 && y <= 7;
        boolean topRight = x >= width - 8 && x <= width - 2 && y >= 1 && y <= 7;
        boolean bottomLeft = x >= 1 && x <= 7 && y >= height - 8 && y <= height - 2;
        return topLeft || topRight || bottomLeft;
    }

    private boolean isFinderInnerEye(int x, int y, int width, int height) {
        // Centre 3x3 de chaque motif de repérage
        boolean topLeft = x >= 3 && x <= 5 && y >= 3 && y <= 5;
        boolean topRight = x >= width - 6 && x <= width - 4 && y >= 3 && y <= 5;
        boolean bottomLeft = x >= 3 && x <= 5 && y >= height - 6 && y <= height - 4;
        return topLeft || topRight || bottomLeft;
    }
}
