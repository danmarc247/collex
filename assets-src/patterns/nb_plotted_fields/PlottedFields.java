import nodebox.graphics.*;
import nodebox.function.CoreVectorFunctions;
import java.io.File;
import java.util.Random;
import static java.lang.Math.*;

/**
 * NodeBox 3.2.0 — Plotted Vector Line Fields & Engraved Architectural Panel Contours.
 * Uses nodebox.graphics.Canvas, Path, Transform, and CoreVectorFunctions on a 1024x1024 torus.
 */
public class PlottedFields {
    static final int S = 1024;
    static final double HALF = S * 0.5;

    static void addWrapped(Canvas c, Path base) {
        for (int oy = -S; oy <= S; oy += S) {
            for (int ox = -S; ox <= S; ox += S) {
                if (ox == 0 && oy == 0) {
                    c.add(base);
                } else {
                    Transform t = new Transform();
                    t.translate(ox, oy);
                    c.add(t.map(base));
                }
            }
        }
    }

    public static void main(String[] args) {
        String out = args.length > 0 ? args[0] : "out.png";
        long seed = args.length > 1 ? Long.parseLong(args[1]) : 5103L;
        Random rng = new Random(seed);

        Canvas c = new Canvas(S, S);
        c.setBackground(new Color(0.68, 0.68, 0.68));

        // 1. Stepped architectural panel plates (4x4 periodic grid with inset bevel frames).
        double cell = S / 4.0;
        for (int gy = 0; gy < 4; gy++) {
            for (int gx = 0; gx < 4; gx++) {
                double cx = -HALF + (gx + 0.5) * cell;
                double cy = -HALF + (gy + 0.5) * cell;
                double plateLum = 0.62 + 0.16 * ((gx * 3 + gy * 5) % 4) / 3.0;
                Path plate = CoreVectorFunctions.rect(new Point(cx, cy), cell - 10, cell - 10, new Point(4, 4));
                plate.setFillColor(new Color(plateLum, plateLum, plateLum));
                plate.setStrokeColor(new Color(0.16, 0.16, 0.16));
                plate.setStrokeWidth(3.0);
                c.add(plate);

                Path inner = CoreVectorFunctions.rect(new Point(cx, cy), cell - 30, cell - 30, new Point(2, 2));
                inner.setFillColor(null);
                inner.setStrokeColor(new Color(0.86, 0.86, 0.86));
                inner.setStrokeWidth(1.6);
                c.add(inner);

                // Corner registration ticks inside each panel.
                for (int sy = -1; sy <= 1; sy += 2) {
                    for (int sx = -1; sx <= 1; sx += 2) {
                        Path dot = CoreVectorFunctions.ellipse(
                                new Point(cx + sx * (cell * 0.5 - 24), cy + sy * (cell * 0.5 - 24)), 7, 7);
                        dot.setFillColor(new Color(0.22, 0.22, 0.22));
                        dot.setStrokeColor(new Color(0.90, 0.90, 0.90));
                        dot.setStrokeWidth(1.2);
                        c.add(dot);
                    }
                }
            }
        }

        // 2. Plotted toroidal contour wave field (continuous periodic vector curves).
        int curves = 48;
        int steps = 256;
        for (int k = 0; k < curves; k++) {
            double v0 = (double) k / curves;
            Path p = new Path();
            p.setFillColor(null);
            double lum = (k % 4 == 0) ? 0.12 : (k % 2 == 0 ? 0.30 : 0.88);
            p.setStrokeColor(new Color(lum, lum, lum, 0.85));
            p.setStrokeWidth((k % 4 == 0) ? 2.6 : 1.3);
            for (int i = 0; i <= steps; i++) {
                double u = (double) i / steps;
                double wave = 0.032 * sin(2 * PI * (2 * u + v0))
                        + 0.018 * cos(2 * PI * (4 * u - 2 * v0))
                        + 0.008 * sin(2 * PI * (6 * u + 3 * v0));
                double x = -HALF + u * S;
                double y = -HALF + (v0 + wave) * S;
                if (i == 0) p.moveto(x, y);
                else p.lineto(x, y);
            }
            addWrapped(c, p);
        }

        // 3. Diagonal plotted micro-ticks aligned to periodic tangent field.
        for (int j = 0; j < 16; j++) {
            for (int i = 0; i < 16; i++) {
                double u = (i + 0.5) / 16.0;
                double v = (j + 0.5) / 16.0;
                double ang = 45.0 * sin(2 * PI * (u + v)) + (rng.nextDouble() - 0.5) * 6.0;
                Path tick = CoreVectorFunctions.lineAngle(
                        new Point(-HALF + u * S, -HALF + v * S), ang, 22.0, 2);
                tick.setFillColor(null);
                tick.setStrokeColor(new Color(0.18, 0.18, 0.18, 0.72));
                tick.setStrokeWidth(1.5);
                addWrapped(c, tick);
            }
        }

        c.save(new File(out));
        System.out.println("DONE PlottedFields " + out);
    }
}
