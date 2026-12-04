package sn.gouv.mfptsp.socle.config;

import sn.gouv.mfptsp.socle.cors.DynamicCorsConfigurationSource;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.filter.CorsFilter;

@Configuration
public class CorsConfig {

    /**
     * Filtre CORS dynamique : les origines autorisées proviennent de la table
     * {@code cors_allowed_origins} (voir {@link DynamicCorsConfigurationSource}).
     */
    @Bean
    public FilterRegistrationBean<CorsFilter> corsFilter(DynamicCorsConfigurationSource source) {
        FilterRegistrationBean<CorsFilter> registration = new FilterRegistrationBean<>(new CorsFilter(source));
        registration.addUrlPatterns("/*");
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE);
        return registration;
    }
}
