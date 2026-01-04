FROM php:8.1-fpm

# System deps
RUN apt-get update && apt-get install -y \
    git \
    unzip \
    libpq-dev \
    libzip-dev \
    libonig-dev \
    libpng-dev \
    libjpeg-dev \
    libfreetype6-dev \
    zip \
    curl \
  && docker-php-ext-configure zip \
  && docker-php-ext-install pdo pdo_pgsql zip exif bcmath gd pcntl

# Install composer
COPY --from=composer:2.4 /usr/bin/composer /usr/bin/composer

# Install Redis extension
RUN pecl install redis && docker-php-ext-enable redis

WORKDIR /var/www/html

# Copy composer files first to leverage caching
COPY composer.json composer.lock* /var/www/html/

# Install PHP deps (if composer.json exists)
RUN if [ -f composer.json ]; then composer install --no-dev --optimize-autoloader --no-interaction; fi

# Permissions
RUN usermod -u 1000 www-data || true

CMD ["php-fpm"]
